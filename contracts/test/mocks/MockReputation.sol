// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract MockReputation {
    struct F {
        uint256 agentId;
        int128 value;
        string tag2;
    }

    F[] public feedback;
    bool public broken;

    function setBroken(bool b) external {
        broken = b;
    }

    function count() external view returns (uint256) {
        return feedback.length;
    }

    function giveFeedback(
        uint256 agentId,
        int128 value,
        uint8,
        string calldata,
        string calldata tag2,
        string calldata,
        string calldata,
        bytes32
    ) external {
        require(!broken, "reputation down");
        feedback.push(F(agentId, value, tag2));
    }
}
