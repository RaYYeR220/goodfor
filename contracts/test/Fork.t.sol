// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {GoodforBureau} from "../src/GoodforBureau.sol";
import {ISelfAgentRegistry} from "../src/interfaces/ISelfAgentRegistry.sol";
import {IERC3009} from "../src/interfaces/IERC3009.sol";

/// @notice Runs against Celo mainnet state: `forge test --match-contract Fork --fork-url https://forno.celo.org`
contract ForkTest is Test {
    address constant REGISTRY = 0xaC3DF9ABf80d0F5c020C06B04Cced27763355944;
    address constant VISA = 0xCa97f7586CF9De62B8ca516d7Ee25f6AEae5e109;
    address constant REPUTATION = 0x69Da18CF4Ac27121FD99cEB06e38c3DC78F363f4;
    address constant USDT = 0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e;
    address constant USDC = 0xcebA9300f2b948710d2653dD7B07f33A8B32118C;

    GoodforBureau bureau;
    address issuer = makeAddr("issuer");
    address float_ = makeAddr("float");

    function setUp() public {
        if (block.chainid != 42220) return;
        bureau = new GoodforBureau(REGISTRY, VISA, REPUTATION, USDT, USDC, float_, issuer, 3 days);
    }

    function _agentOf(uint256 id) internal view returns (address a) {
        // wallet-free agents own their own NFT; use the owner when it resolves back to the id
        (bool ok, bytes memory out) = REGISTRY.staticcall(abi.encodeWithSignature("ownerOf(uint256)", id));
        if (!ok) return address(0);
        a = abi.decode(out, (address));
        if (ISelfAgentRegistry(REGISTRY).getAgentId(bytes32(uint256(uint160(a)))) != id) a = address(0);
    }

    function test_realRegistryStanding() public {
        if (block.chainid != 42220) return;
        uint256 found;
        for (uint256 id = 200; id < 240 && found < 3; id++) {
            address a = _agentOf(id);
            if (a == address(0)) continue;
            GoodforBureau.Standing memory s = bureau.standing(a);
            if (!s.ok) continue;
            found++;
            assertEq(s.agentId, id);
            assertGt(s.nullifier, 0);
            assertGe(s.limit, bureau.STARTER_LIMIT());
            // a real draw against the live registry
            vm.prank(issuer);
            uint256 drawId = bureau.draw(
                a, makeAddr("seller"), USDT, 10_000, keccak256(abi.encode(id)), uint64(block.timestamp + 60), bytes32(id), "GET example.com/"
            );
            assertEq(bureau.getDraw(drawId).nullifier, s.nullifier);
        }
        assertGt(found, 0, "no verified wallet-free agent found in range");
    }

    function test_unregisteredRefusedOnMainnet() public {
        if (block.chainid != 42220) return;
        GoodforBureau.Standing memory s = bureau.standing(makeAddr("nobody"));
        assertFalse(s.ok);
        assertEq(s.reason, 1);
    }

    function test_tokensExposeEip3009State() public view {
        if (block.chainid != 42220) return;
        assertFalse(IERC3009(USDT).authorizationState(float_, bytes32(uint256(1))));
        assertTrue(IERC3009(USDT).DOMAIN_SEPARATOR() != bytes32(0));
        assertFalse(IERC3009(USDC).authorizationState(float_, bytes32(uint256(1))));
        assertTrue(IERC3009(USDC).DOMAIN_SEPARATOR() != bytes32(0));
    }
}
