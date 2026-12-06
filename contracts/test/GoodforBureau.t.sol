// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {GoodforBureau} from "../src/GoodforBureau.sol";
import {MockSelfRegistry} from "./mocks/MockSelfRegistry.sol";
import {MockVisa} from "./mocks/MockVisa.sol";
import {MockERC3009} from "./mocks/MockERC3009.sol";
import {MockReputation} from "./mocks/MockReputation.sol";

contract GoodforBureauTest is Test {
    GoodforBureau bureau;
    MockSelfRegistry reg;
    MockVisa visa;
    MockERC3009 usdt;
    MockERC3009 usdc;
    MockReputation rep;

    address issuer = makeAddr("issuer");
    address float_ = makeAddr("float");

    // Human 1 runs agents A and B. Human 2 runs agent C. U is not registered.
    uint256 constant H1 = 111;
    uint256 constant H2 = 222;
    uint256 pkA = 0xA11CE;
    uint256 pkB = 0xB0B;
    uint256 pkC = 0xC0FFEE;
    address A;
    address B;
    address C;
    address U = makeAddr("unverified");
    address seller = makeAddr("seller");

    uint64 constant TERM = 3 days;
    bytes32 constant TWA_TYPEHASH = keccak256(
        "TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
    );

    function setUp() public {
        A = vm.addr(pkA);
        B = vm.addr(pkB);
        C = vm.addr(pkC);
        reg = new MockSelfRegistry();
        visa = new MockVisa();
        usdt = new MockERC3009("Tether USD", "1");
        usdc = new MockERC3009("USDC", "2");
        rep = new MockReputation();
        bureau = new GoodforBureau(
            address(reg), address(visa), address(rep), address(usdt), address(usdc), float_, issuer, TERM
        );
        reg.setAgent(A, 1, H1, 18, true); // adult + OFAC clear: verified line
        reg.setAgent(B, 2, H1, 0, false); // same human, nothing disclosed: starter reach
        reg.setAgent(C, 3, H2, 18, true);
    }

    // ---------- helpers ----------
    uint256 nonceSeq;

    function _draw(address agent, address to, uint128 amount) internal returns (uint256) {
        nonceSeq++;
        vm.prank(issuer);
        return bureau.draw(
            agent,
            to,
            address(usdt),
            amount,
            keccak256(abi.encode("n", nonceSeq)),
            uint64(block.timestamp + 300),
            keccak256(abi.encode("r", nonceSeq)),
            "POST gateway.usebuy.ai/v1/browser/sessions"
        );
    }

    function _sig(uint256 pk, address token, address from, uint256 value, bytes32 nonce)
        internal
        view
        returns (bytes memory)
    {
        bytes32 sh = keccak256(abi.encode(TWA_TYPEHASH, from, float_, value, 0, type(uint64).max, nonce));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", MockERC3009(token).DOMAIN_SEPARATOR(), sh));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _settle(uint256 pk, address from, uint256 nullifier, uint256 value, bytes32 nonce) internal {
        usdt.markUsed(from, nonce);
        bytes memory sig = _sig(pk, address(usdt), from, value, nonce);
        vm.prank(issuer);
        bureau.settle(nullifier, address(usdt), from, value, 0, type(uint64).max, nonce, sig);
    }

    // ---------- eligibility + limits ----------
    function test_drawOpensLineAndRecords() public {
        uint256 id = _draw(A, seller, 40_000);
        assertEq(id, 1);
        GoodforBureau.Standing memory s = bureau.standing(A);
        assertTrue(s.ok);
        assertEq(s.agentId, 1);
        assertEq(s.nullifier, H1);
        assertEq(s.limit, 1_000_000);
        assertEq(s.outstanding, 40_000);
        assertEq(s.available, 960_000);
        assertEq(s.dueAt, block.timestamp + TERM);
        GoodforBureau.Draw memory d = bureau.getDraw(1);
        assertEq(d.agent, A);
        assertEq(d.seller, seller);
        assertEq(d.amount, 40_000);
    }

    function test_starterReachForUndisclosedAgent() public view {
        GoodforBureau.Standing memory s = bureau.standing(B);
        assertTrue(s.ok);
        assertEq(s.limit, 250_000);
    }

    function test_siblingSharesOutstanding() public {
        for (uint256 i; i < 5; i++) {
            _draw(A, seller, 50_000);
        }
        // human 1 now owes $0.25; B's reach is the $0.25 starter line -> full
        GoodforBureau.Standing memory s = bureau.standing(B);
        assertEq(s.outstanding, 250_000);
        assertEq(s.available, 0);
        vm.expectRevert(abi.encodeWithSelector(GoodforBureau.OverLimit.selector, uint256(0)));
        _draw(B, seller, 10_000);
        // human 2 is untouched
        assertEq(bureau.standing(C).outstanding, 0);
    }

    function test_overLimitReportsAvailable() public {
        for (uint256 i; i < 19; i++) {
            _draw(A, seller, 50_000);
        }
        _draw(A, seller, 40_000);
        vm.expectRevert(abi.encodeWithSelector(GoodforBureau.OverLimit.selector, uint256(10_000)));
        _draw(A, seller, 50_000);
    }

    function test_drawCap() public {
        vm.expectRevert(GoodforBureau.OverDrawCap.selector);
        _draw(A, seller, 50_001);
        vm.expectRevert(GoodforBureau.OverDrawCap.selector);
        _draw(A, seller, 0);
    }

    function test_visaTierRaisesLimit() public {
        visa.setTier(1, 2);
        assertEq(bureau.standing(A).limit, 2_000_000);
    }

    function test_visaOutageFallsBackToNoBonus() public {
        visa.setTier(1, 2);
        visa.setBroken(true);
        assertEq(bureau.standing(A).limit, 1_000_000);
        _draw(A, seller, 10_000);
    }

    function test_adult21WithTopVisa() public {
        visa.setTier(1, 3);
        reg.setAgent(A, 1, H1, 21, true);
        // 1.00 + 1.50 = 2.50 < 5.00; history pushes later. Cap is asserted in the history test.
        assertEq(bureau.standing(A).limit, 2_500_000);
    }

    // ---------- refusals ----------
    function test_unverifiedRefused() public {
        vm.expectRevert(abi.encodeWithSelector(GoodforBureau.NotVerified.selector, uint8(1)));
        _draw(U, seller, 10_000);
        GoodforBureau.Standing memory s = bureau.standing(U);
        assertFalse(s.ok);
        assertEq(s.reason, 1);
    }

    function test_staleProofRefused() public {
        reg.setFresh(1, false);
        vm.expectRevert(abi.encodeWithSelector(GoodforBureau.NotVerified.selector, uint8(2)));
        _draw(A, seller, 10_000);
    }

    function test_revokedAgentRefused() public {
        _draw(A, seller, 10_000);
        reg.revoke(A);
        vm.expectRevert(abi.encodeWithSelector(GoodforBureau.NotVerified.selector, uint8(1)));
        _draw(A, seller, 10_000);
    }

    function test_selfDealingSellerRefused() public {
        // A tries to pay B: same human -> cash-out of credit
        vm.expectRevert(GoodforBureau.SelfDealing.selector);
        _draw(A, B, 10_000);
        vm.expectRevert(GoodforBureau.SelfDealing.selector);
        _draw(A, A, 10_000);
        vm.expectRevert(GoodforBureau.SelfDealing.selector);
        _draw(A, float_, 10_000);
        // paying another human's agent is a normal purchase
        _draw(A, C, 10_000);
    }

    function test_refReplayRefused() public {
        vm.startPrank(issuer);
        bureau.draw(A, seller, address(usdt), 10_000, bytes32("n1"), uint64(block.timestamp + 60), bytes32("ref"), "m");
        vm.expectRevert(GoodforBureau.RefUsed.selector);
        bureau.draw(A, seller, address(usdt), 10_000, bytes32("n2"), uint64(block.timestamp + 60), bytes32("ref"), "m");
        vm.stopPrank();
    }

    function test_memoLengthBounded() public {
        string memory long = string(new bytes(161));
        vm.prank(issuer);
        vm.expectRevert(GoodforBureau.MemoTooLong.selector);
        bureau.draw(A, seller, address(usdt), 10_000, bytes32("n"), uint64(block.timestamp + 60), bytes32("r"), long);
    }

    function test_onlyIssuerDraws() public {
        vm.expectRevert(GoodforBureau.NotIssuer.selector);
        bureau.draw(A, seller, address(usdt), 10_000, bytes32("n"), uint64(block.timestamp + 60), bytes32("r"), "m");
    }

    function test_unknownAssetRefused() public {
        vm.prank(issuer);
        vm.expectRevert(GoodforBureau.UnknownAsset.selector);
        bureau.draw(A, seller, address(0xdead), 10_000, bytes32("n"), uint64(block.timestamp + 60), bytes32("r"), "m");
    }

    function test_freezeByOwnAgentStopsSibling() public {
        vm.prank(B);
        bureau.freeze(true);
        vm.expectRevert(GoodforBureau.LineFrozen.selector);
        _draw(A, seller, 10_000);
        assertEq(bureau.standing(A).reason, 5);
        vm.prank(A);
        bureau.freeze(false);
        _draw(A, seller, 10_000);
    }

    function test_strangerCannotFreeze() public {
        vm.prank(U);
        vm.expectRevert(abi.encodeWithSelector(GoodforBureau.NotVerified.selector, uint8(1)));
        bureau.freeze(true);
    }

    function test_issuerFreeze() public {
        vm.prank(issuer);
        bureau.issuerFreeze(H2, true);
        vm.expectRevert(GoodforBureau.LineFrozen.selector);
        _draw(C, seller, 10_000);
        // the person cannot lift the issuer's hold
        vm.prank(C);
        bureau.freeze(false);
        vm.expectRevert(GoodforBureau.LineFrozen.selector);
        _draw(C, seller, 10_000);
        vm.prank(issuer);
        bureau.issuerFreeze(H2, false);
        _draw(C, seller, 10_000);
    }

    function test_personFreezeRelayedByIssuer() public {
        vm.prank(issuer);
        bureau.personFreeze(H1, true);
        vm.expectRevert(GoodforBureau.LineFrozen.selector);
        _draw(B, seller, 10_000);
        vm.prank(A);
        bureau.freeze(false);
        _draw(B, seller, 10_000);
        vm.expectRevert(GoodforBureau.NotIssuer.selector);
        bureau.personFreeze(H1, true);
    }

    // ---------- void ----------
    function test_voidUnusedAfterExpiry() public {
        uint256 id = _draw(A, seller, 40_000);
        vm.expectRevert(GoodforBureau.NotExpired.selector);
        bureau.voidDraw(id);
        vm.warp(block.timestamp + 301);
        bureau.voidDraw(id);
        assertEq(bureau.standing(A).outstanding, 0);
        assertEq(bureau.standing(A).dueAt, 0);
        vm.expectRevert(GoodforBureau.AlreadyVoided.selector);
        bureau.voidDraw(id);
    }

    function test_voidRefusedWhenSellerCollected() public {
        uint256 id = _draw(A, seller, 40_000);
        GoodforBureau.Draw memory d = bureau.getDraw(id);
        usdt.markUsed(float_, d.nonce);
        vm.warp(block.timestamp + 301);
        vm.expectRevert(GoodforBureau.AuthorizationUsed.selector);
        bureau.voidDraw(id);
    }

    // ---------- settle ----------
    function test_settleReducesAndRaisesLimitOnTime() public {
        _draw(A, seller, 50_000);
        _draw(B, seller, 30_000);
        _settle(pkB, B, H1, 80_000, bytes32("s1"));
        GoodforBureau.Standing memory s = bureau.standing(A);
        assertEq(s.outstanding, 0);
        assertEq(s.dueAt, 0);
        assertEq(s.limit, 1_250_000); // +$0.25 for an on-time statement
        assertEq(rep.count(), 1); // feedback written to the agent's reputation
    }

    function test_settleNeedsTokenToHaveExecutedIt() public {
        _draw(A, seller, 50_000);
        bytes memory sig = _sig(pkA, address(usdt), A, 50_000, bytes32("s2"));
        vm.prank(issuer);
        vm.expectRevert(GoodforBureau.NotPaidOnToken.selector);
        bureau.settle(H1, address(usdt), A, 50_000, 0, type(uint64).max, bytes32("s2"), sig);
    }

    function test_settleSignatureMustPayFloat() public {
        _draw(A, seller, 50_000);
        usdt.markUsed(A, bytes32("s3"));
        // signature for a different value -> digest mismatch
        bytes memory sig = _sig(pkA, address(usdt), A, 1, bytes32("s3"));
        vm.prank(issuer);
        vm.expectRevert(GoodforBureau.BadSignature.selector);
        bureau.settle(H1, address(usdt), A, 50_000, 0, type(uint64).max, bytes32("s3"), sig);
    }

    function test_settleNonceSingleUse() public {
        _draw(A, seller, 50_000);
        _settle(pkA, A, H1, 20_000, bytes32("s4"));
        bytes memory sig = _sig(pkA, address(usdt), A, 20_000, bytes32("s4"));
        vm.prank(issuer);
        vm.expectRevert(GoodforBureau.SettlementUsed.selector);
        bureau.settle(H1, address(usdt), A, 20_000, 0, type(uint64).max, bytes32("s4"), sig);
    }

    function test_payersCannotApplyPaymentsThemselves() public {
        _draw(A, seller, 50_000);
        // A signs two authorizations with one nonce: a real $0.000001 transfer it executes,
        // and a $0.05 "payment" it never executes. The token now marks the nonce used.
        usdt.markUsed(A, bytes32("s5"));
        bytes memory fake = _sig(pkA, address(usdt), A, 50_000, bytes32("s5"));
        vm.prank(A);
        vm.expectRevert(GoodforBureau.NotIssuer.selector);
        bureau.settle(H1, address(usdt), A, 50_000, 0, type(uint64).max, bytes32("s5"), fake);
        vm.prank(C);
        vm.expectRevert(GoodforBureau.NotIssuer.selector);
        bureau.settle(H1, address(usdt), A, 50_000, 0, type(uint64).max, bytes32("s5"), fake);
        assertEq(bureau.standing(A).outstanding, 50_000);
    }

    function test_issuerAttributesAPaymentFromAnyWallet() public {
        _draw(A, seller, 50_000);
        _settle(pkC, C, H1, 50_000, bytes32("s5b"));
        assertEq(bureau.standing(A).outstanding, 0);
    }

    function test_settleInUsdc() public {
        _draw(A, seller, 50_000);
        usdc.markUsed(A, bytes32("s6"));
        bytes memory sig = _sig(pkA, address(usdc), A, 50_000, bytes32("s6"));
        vm.prank(issuer);
        bureau.settle(H1, address(usdc), A, 50_000, 0, type(uint64).max, bytes32("s6"), sig);
        assertEq(bureau.standing(A).outstanding, 0);
    }

    function test_reputationOutageDoesNotBlockSettlement() public {
        rep.setBroken(true);
        _draw(A, seller, 50_000);
        _settle(pkA, A, H1, 50_000, bytes32("s7"));
        assertEq(bureau.standing(A).outstanding, 0);
    }

    function test_historyGrowthIsCapped() public {
        visa.setTier(1, 3);
        reg.setAgent(A, 1, H1, 21, true);
        for (uint256 i; i < 12; i++) {
            _draw(A, seller, 10_000);
            _settle(pkA, A, H1, 10_000, keccak256(abi.encode("h", i)));
        }
        assertEq(bureau.standing(A).limit, 5_000_000);
    }

    // ---------- default ----------
    function test_defaultAfterDueBlocksWholeHuman() public {
        _draw(A, seller, 50_000);
        vm.expectRevert(GoodforBureau.NotDue.selector);
        bureau.markDefault(H1);
        vm.warp(block.timestamp + TERM + 1);
        bureau.markDefault(H1); // anyone can call it
        vm.expectRevert(GoodforBureau.LineDefaulted.selector);
        _draw(B, seller, 10_000);
        assertEq(bureau.standing(B).reason, 6);
        assertEq(rep.count(), 1);
        // paying in full cures the line but resets history
        _settle(pkA, A, H1, 50_000, bytes32("cure"));
        assertTrue(bureau.standing(A).ok);
        assertEq(bureau.standing(A).limit, 1_000_000);
    }

    function test_lateButNotDefaultedEarnsNoRaise() public {
        _draw(A, seller, 50_000);
        vm.warp(block.timestamp + TERM + 1);
        _settle(pkA, A, H1, 50_000, bytes32("late"));
        assertEq(bureau.standing(A).limit, 1_000_000);
    }

    function test_drawsOfNullifier() public {
        _draw(A, seller, 10_000);
        _draw(B, seller, 10_000);
        _draw(C, seller, 10_000);
        uint256[] memory ids = bureau.drawsOf(H1);
        assertEq(ids.length, 2);
        assertEq(ids[0], 1);
        assertEq(ids[1], 2);
        assertEq(bureau.drawCount(), 3);
    }

    function test_setIssuer() public {
        address next = makeAddr("next");
        vm.prank(issuer);
        bureau.setIssuer(next);
        vm.prank(next);
        bureau.draw(A, seller, address(usdt), 10_000, bytes32("n"), uint64(block.timestamp + 60), bytes32("r"), "m");
    }

    // ---------- invariant-style fuzz: shared limit holds across agents ----------
    function testFuzz_sharedLimitNeverExceeded(uint8[20] calldata who, uint16[20] calldata amt) public {
        for (uint256 i; i < 20; i++) {
            address ag = who[i] % 2 == 0 ? A : B;
            uint128 a = uint128(uint256(amt[i]) % 50_000) + 1;
            nonceSeq++;
            vm.prank(issuer);
            try bureau.draw(
                ag,
                seller,
                address(usdt),
                a,
                keccak256(abi.encode("fn", nonceSeq)),
                uint64(block.timestamp + 300),
                keccak256(abi.encode("fr", nonceSeq)),
                "m"
            ) {} catch {}
            GoodforBureau.Standing memory s = bureau.standing(A);
            assertLe(s.outstanding, 1_000_000);
        }
    }
}
