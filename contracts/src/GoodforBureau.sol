// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {ISelfAgentRegistry} from "./interfaces/ISelfAgentRegistry.sol";
import {ICeloAgentVisa} from "./interfaces/ICeloAgentVisa.sol";
import {IERC3009} from "./interfaces/IERC3009.sol";
import {IAgentReputation} from "./interfaces/IAgentReputation.sol";

/// @title GoodforBureau
/// @notice The credit bureau behind Goodfor. One person gets one credit line, keyed by the Self
///         human nullifier, and every agent that person registers with Self Agent ID draws on it.
///         Each draw is recorded here before Goodfor signs the x402 payment, and reverts unless:
///         the agent has a fresh Self proof, the person's shared line has room, the seller is not
///         an agent of the same person, and the request has not been seen before.
///         Settlement is proven from the token itself (EIP-3009 authorization state + signature),
///         defaults are permissionless after the due date, and the outcome is written to the
///         agent's ERC-8004 reputation.
contract GoodforBureau {
    // ------------------------------------------------------------------ constants
    uint128 public constant DRAW_CAP = 50_000; // $0.05 per purchase (6 decimals)
    uint128 public constant STARTER_LIMIT = 250_000; // human-backed, nothing else disclosed
    uint128 public constant VERIFIED_LIMIT = 1_000_000; // 18+ and sanctions-screened
    uint128 public constant VISA_STEP = 500_000; // per Celo Agent Visa tier
    uint128 public constant HISTORY_STEP = 250_000; // per statement paid on time
    uint128 public constant MAX_LIMIT = 5_000_000;

    bytes32 private constant TWA_TYPEHASH = keccak256(
        "TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
    );

    uint8 public constant OK = 0;
    uint8 public constant R_NOT_HUMAN_BACKED = 1;
    uint8 public constant R_PROOF_STALE = 2;
    uint8 public constant R_FROZEN = 5;
    uint8 public constant R_DEFAULTED = 6;

    // ------------------------------------------------------------------ config
    ISelfAgentRegistry public immutable registry;
    ICeloAgentVisa public immutable visa;
    IAgentReputation public immutable reputation;
    address public immutable usdt;
    address public immutable usdc;
    address public immutable float;
    uint64 public immutable term;
    address public issuer;

    // ------------------------------------------------------------------ state
    struct Line {
        uint128 outstanding;
        uint128 drawnTotal;
        uint128 settledTotal;
        uint64 dueAt;
        uint32 onTime;
        uint32 drawCount;
        uint256 lastAgentId;
        bool opened;
        bool frozen; // set by the person (any of their agents)
        bool defaulted;
        bool riskHold; // set by the issuer; the person cannot lift it
    }

    struct Draw {
        uint256 nullifier;
        uint256 agentId;
        address agent;
        address seller;
        address asset;
        uint128 amount;
        uint64 validBefore;
        uint64 at;
        bytes32 nonce;
        bytes32 ref;
        bool voided;
    }

    struct Standing {
        bool ok;
        uint8 reason;
        uint256 agentId;
        uint256 nullifier;
        uint128 limit;
        uint128 outstanding;
        uint128 available;
        uint64 dueAt;
        uint8 visaTier;
        bool adultScreened;
    }

    mapping(uint256 nullifier => Line) private _lines;
    mapping(uint256 nullifier => uint256[]) private _drawsOf;
    Draw[] private _draws; // drawId = index + 1
    mapping(bytes32 ref => bool) public refUsed;
    mapping(address from => mapping(bytes32 nonce => bool)) public settlementUsed;

    // ------------------------------------------------------------------ events
    event LineOpened(uint256 indexed nullifier, uint256 indexed agentId, uint128 limit);
    event Drawn(
        uint256 indexed drawId,
        uint256 indexed nullifier,
        uint256 indexed agentId,
        address agent,
        address seller,
        address asset,
        uint128 amount,
        bytes32 nonce,
        bytes32 ref,
        string memo
    );
    event Voided(uint256 indexed drawId, uint256 indexed nullifier, uint128 amount);
    event Settled(uint256 indexed nullifier, address indexed from, address asset, uint256 value, bytes32 nonce, bool onTime);
    event Defaulted(uint256 indexed nullifier, uint128 outstanding);
    event Cured(uint256 indexed nullifier);
    event FrozenSet(uint256 indexed nullifier, bool on, address by);
    event RiskHoldSet(uint256 indexed nullifier, bool on);
    event IssuerChanged(address issuer);

    // ------------------------------------------------------------------ errors
    error NotIssuer();
    error NotVerified(uint8 reason);
    error LineFrozen();
    error LineDefaulted();
    error OverLimit(uint256 available);
    error OverDrawCap();
    error SelfDealing();
    error RefUsed();
    error UnknownAsset();
    error NotExpired();
    error AlreadyVoided();
    error AuthorizationUsed();
    error NoSuchDraw();
    error NotPaidOnToken();
    error BadSignature();
    error SettlementUsed();
    error NoLine();
    error NotDue();
    error MemoTooLong();

    modifier onlyIssuer() {
        if (msg.sender != issuer) revert NotIssuer();
        _;
    }

    constructor(
        address registry_,
        address visa_,
        address reputation_,
        address usdt_,
        address usdc_,
        address float_,
        address issuer_,
        uint64 term_
    ) {
        registry = ISelfAgentRegistry(registry_);
        visa = ICeloAgentVisa(visa_);
        reputation = IAgentReputation(reputation_);
        usdt = usdt_;
        usdc = usdc_;
        float = float_;
        issuer = issuer_;
        term = term_;
    }

    // ------------------------------------------------------------------ issuer actions

    /// @notice Record a purchase on credit. Called by the issuer before it releases the signed
    ///         x402 payment from the float. Reverts are the refusals.
    /// @param nonce The EIP-3009 nonce of the float's authorization to the seller.
    /// @param ref   keccak256 of the agent's signed request; a request can be credited once.
    /// @param memo  What was bought ("POST host/path"), so a statement can be rebuilt from logs alone.
    function draw(
        address agent,
        address seller,
        address asset,
        uint128 amount,
        bytes32 nonce,
        uint64 validBefore,
        bytes32 ref,
        string calldata memo
    ) external onlyIssuer returns (uint256 drawId) {
        if (bytes(memo).length > 160) revert MemoTooLong();
        if (refUsed[ref]) revert RefUsed();
        if (asset != usdt && asset != usdc) revert UnknownAsset();
        if (amount == 0 || amount > DRAW_CAP) revert OverDrawCap();
        if (seller == address(0) || seller == agent || seller == float) revert SelfDealing();

        Standing memory s = _standing(agent);
        if (s.reason == R_NOT_HUMAN_BACKED || s.reason == R_PROOF_STALE) revert NotVerified(s.reason);
        if (s.reason == R_FROZEN) revert LineFrozen();
        if (s.reason == R_DEFAULTED) revert LineDefaulted();

        uint256 sellerId = registry.getAgentId(_key(seller));
        if (sellerId != 0 && registry.getHumanNullifier(sellerId) == s.nullifier) revert SelfDealing();

        if (uint256(s.outstanding) + amount > s.limit) revert OverLimit(s.available);

        Line storage l = _lines[s.nullifier];
        if (!l.opened) {
            l.opened = true;
            emit LineOpened(s.nullifier, s.agentId, s.limit);
        }
        if (l.outstanding == 0) l.dueAt = uint64(block.timestamp) + term;
        l.outstanding += amount;
        l.drawnTotal += amount;
        l.drawCount += 1;
        l.lastAgentId = s.agentId;
        refUsed[ref] = true;

        _draws.push(
            Draw({
                nullifier: s.nullifier,
                agentId: s.agentId,
                agent: agent,
                seller: seller,
                asset: asset,
                amount: amount,
                validBefore: validBefore,
                at: uint64(block.timestamp),
                nonce: nonce,
                ref: ref,
                voided: false
            })
        );
        drawId = _draws.length;
        _drawsOf[s.nullifier].push(drawId);
        emit Drawn(drawId, s.nullifier, s.agentId, agent, seller, asset, amount, nonce, ref, memo);
    }

    /// @notice Relay a person's own freeze: the issuer checked the Self signature of one of their agents.
    function personFreeze(uint256 nullifier, bool on) external onlyIssuer {
        _lines[nullifier].frozen = on;
        emit FrozenSet(nullifier, on, msg.sender);
    }

    /// @notice The issuer's own hold on a line (risk). A person's unfreeze does not lift it.
    function issuerFreeze(uint256 nullifier, bool on) external onlyIssuer {
        _lines[nullifier].riskHold = on;
        emit RiskHoldSet(nullifier, on);
    }

    function setIssuer(address next) external onlyIssuer {
        issuer = next;
        emit IssuerChanged(next);
    }

    // ------------------------------------------------------------------ permissionless

    /// @notice Release a draw the seller never collected: the float's authorization expired unused.
    function voidDraw(uint256 drawId) external {
        if (drawId == 0 || drawId > _draws.length) revert NoSuchDraw();
        Draw storage d = _draws[drawId - 1];
        if (d.voided) revert AlreadyVoided();
        if (block.timestamp <= d.validBefore) revert NotExpired();
        if (IERC3009(d.asset).authorizationState(float, d.nonce)) revert AuthorizationUsed();
        d.voided = true;
        Line storage l = _lines[d.nullifier];
        l.outstanding = l.outstanding > d.amount ? l.outstanding - d.amount : 0;
        if (l.outstanding == 0) l.dueAt = 0;
        emit Voided(drawId, d.nullifier, d.amount);
    }

    /// @notice Apply a statement payment to a line. Only the issuer applies payments: it sold the
    ///         statement over x402 and saw Celo's facilitator settle this exact authorization. The
    ///         bureau still checks that the token marks the nonce used and that `from` signed a
    ///         transfer of `value` to the float with it. (The token's nonce state alone cannot prove
    ///         which authorization executed: a payer could sign two with one nonce and execute the
    ///         cheaper one. So this function is not open to payers.)
    function settle(
        uint256 nullifier,
        address asset,
        address from,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        bytes calldata signature
    ) external onlyIssuer {
        if (asset != usdt && asset != usdc) revert UnknownAsset();
        if (settlementUsed[from][nonce]) revert SettlementUsed();
        if (!IERC3009(asset).authorizationState(from, nonce)) revert NotPaidOnToken();
        bytes32 structHash = keccak256(abi.encode(TWA_TYPEHASH, from, float, value, validAfter, validBefore, nonce));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", IERC3009(asset).DOMAIN_SEPARATOR(), structHash));
        if (!SignatureChecker.isValidSignatureNow(from, digest, signature)) revert BadSignature();
        Line storage l = _lines[nullifier];
        if (!l.opened) revert NoLine();
        settlementUsed[from][nonce] = true;

        uint128 applied = value > l.outstanding ? l.outstanding : uint128(value);
        l.outstanding -= applied;
        l.settledTotal += applied;

        bool onTime;
        if (l.outstanding == 0) {
            if (l.defaulted) {
                l.defaulted = false;
                l.onTime = 0;
                emit Cured(nullifier);
            } else if (block.timestamp <= l.dueAt) {
                onTime = true;
                l.onTime += 1;
            }
            l.dueAt = 0;
        }
        emit Settled(nullifier, from, asset, value, nonce, onTime);
        if (l.outstanding == 0) _feedback(l.lastAgentId, 1, onTime ? "paid-on-time" : "paid");
    }

    /// @notice After the due date, anyone can mark an unpaid line as defaulted. Every agent of that
    ///         person is refused until the line is paid in full.
    function markDefault(uint256 nullifier) external {
        Line storage l = _lines[nullifier];
        if (l.defaulted || l.outstanding == 0 || l.dueAt == 0 || block.timestamp <= l.dueAt) revert NotDue();
        l.defaulted = true;
        emit Defaulted(nullifier, l.outstanding);
        _feedback(l.lastAgentId, -1, "defaulted");
    }

    /// @notice Any registered agent of a person can freeze (or unfreeze) that person's line.
    function freeze(bool on) external {
        uint256 id = registry.getAgentId(_key(msg.sender));
        if (id == 0) revert NotVerified(R_NOT_HUMAN_BACKED);
        uint256 nullifier = registry.getHumanNullifier(id);
        _lines[nullifier].frozen = on;
        emit FrozenSet(nullifier, on, msg.sender);
    }

    // ------------------------------------------------------------------ views

    /// @notice What any merchant can check before serving an agent on credit.
    function standing(address agent) external view returns (Standing memory) {
        return _standing(agent);
    }

    function lineOf(uint256 nullifier) external view returns (Line memory) {
        return _lines[nullifier];
    }

    function drawsOf(uint256 nullifier) external view returns (uint256[] memory) {
        return _drawsOf[nullifier];
    }

    function getDraw(uint256 drawId) external view returns (Draw memory) {
        if (drawId == 0 || drawId > _draws.length) revert NoSuchDraw();
        return _draws[drawId - 1];
    }

    function drawCount() external view returns (uint256) {
        return _draws.length;
    }

    // ------------------------------------------------------------------ internals

    function _standing(address agent) internal view returns (Standing memory s) {
        bytes32 k = _key(agent);
        s.agentId = registry.getAgentId(k);
        if (s.agentId == 0 || !registry.isVerifiedAgent(k)) {
            s.reason = R_NOT_HUMAN_BACKED;
            return s;
        }
        if (!registry.isProofFresh(s.agentId)) {
            s.reason = R_PROOF_STALE;
            return s;
        }
        s.nullifier = registry.getHumanNullifier(s.agentId);
        ISelfAgentRegistry.AgentCredentials memory c = registry.getAgentCredentials(s.agentId);
        s.adultScreened = c.olderThan >= 18 && (c.ofac[0] || c.ofac[1]);
        s.visaTier = _visaTier(s.agentId);

        Line storage l = _lines[s.nullifier];
        uint256 lim = uint256(s.adultScreened ? VERIFIED_LIMIT : STARTER_LIMIT) + uint256(s.visaTier) * VISA_STEP
            + uint256(l.onTime) * HISTORY_STEP;
        s.limit = lim > MAX_LIMIT ? MAX_LIMIT : uint128(lim);
        s.outstanding = l.outstanding;
        s.available = s.limit > l.outstanding ? s.limit - l.outstanding : 0;
        s.dueAt = l.dueAt;

        if (l.frozen || l.riskHold) s.reason = R_FROZEN;
        else if (l.defaulted) s.reason = R_DEFAULTED;
        s.ok = s.reason == OK;
    }

    function _visaTier(uint256 agentId) internal view returns (uint8 tier) {
        try visa.getTier(agentId) returns (uint8 t) {
            tier = t > 3 ? 3 : t;
        } catch {
            tier = 0;
        }
    }

    function _feedback(uint256 agentId, int128 value, string memory tag2) internal {
        if (agentId == 0) return;
        try reputation.giveFeedback(agentId, value, 0, "goodfor-credit", tag2, "", "", bytes32(0)) {} catch {}
    }

    function _key(address a) internal pure returns (bytes32) {
        return bytes32(uint256(uint160(a)));
    }
}
