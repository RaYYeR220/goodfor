// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice The subset of Self's SelfAgentRegistry (ERC-8004 + proof-of-human) that Goodfor reads.
interface ISelfAgentRegistry {
    struct AgentCredentials {
        string issuingState;
        string[] name;
        string idNumber;
        string nationality;
        string dateOfBirth;
        string gender;
        string expiryDate;
        uint256 olderThan;
        bool[3] ofac;
    }

    function getAgentId(bytes32 agentKey) external view returns (uint256);
    function isVerifiedAgent(bytes32 agentKey) external view returns (bool);
    function isProofFresh(uint256 agentId) external view returns (bool);
    function getHumanNullifier(uint256 agentId) external view returns (uint256);
    function getAgentCredentials(uint256 agentId) external view returns (AgentCredentials memory);
}
