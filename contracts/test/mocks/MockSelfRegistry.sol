// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ISelfAgentRegistry} from "../../src/interfaces/ISelfAgentRegistry.sol";

contract MockSelfRegistry is ISelfAgentRegistry {
    struct A {
        uint256 id;
        uint256 nullifier;
        bool verified;
        bool fresh;
        uint256 olderThan;
        bool ofac0;
        bool ofac1;
    }

    mapping(bytes32 => uint256) public idOf;
    mapping(uint256 => A) public agents;

    function setAgent(address agent, uint256 id, uint256 nullifier, uint256 olderThan, bool ofacClear) external {
        bytes32 k = bytes32(uint256(uint160(agent)));
        idOf[k] = id;
        agents[id] = A(id, nullifier, true, true, olderThan, ofacClear, ofacClear);
    }

    function setFresh(uint256 id, bool fresh) external {
        agents[id].fresh = fresh;
    }

    function revoke(address agent) external {
        bytes32 k = bytes32(uint256(uint160(agent)));
        agents[idOf[k]].verified = false;
        idOf[k] = 0;
    }

    function setOfac(uint256 id, bool o0, bool o1) external {
        agents[id].ofac0 = o0;
        agents[id].ofac1 = o1;
    }

    function getAgentId(bytes32 k) external view returns (uint256) {
        return idOf[k];
    }

    function isVerifiedAgent(bytes32 k) external view returns (bool) {
        uint256 id = idOf[k];
        return id != 0 && agents[id].verified;
    }

    function isProofFresh(uint256 id) external view returns (bool) {
        return agents[id].fresh;
    }

    function getHumanNullifier(uint256 id) external view returns (uint256) {
        return agents[id].nullifier;
    }

    function proofExpiresAt(uint256 id) external view returns (uint256) {
        return agents[id].fresh ? block.timestamp + 365 days : block.timestamp - 1;
    }

    function getProofProvider(uint256) external pure returns (address) {
        return address(0x5e1f);
    }

    function selfProofProvider() external pure returns (address) {
        return address(0x5e1f);
    }

    function getAgentCountForHuman(uint256) external pure returns (uint256) {
        return 1;
    }

    function getAgentCredentials(uint256 id) external view returns (AgentCredentials memory c) {
        c.olderThan = agents[id].olderThan;
        c.ofac[0] = agents[id].ofac0;
        c.ofac[1] = agents[id].ofac1;
    }
}
