// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @notice Celo Agent Visa: tiered soulbound visas keyed by Self agentId (0 = none, 1-3).
interface ICeloAgentVisa {
    function getTier(uint256 agentId) external view returns (uint8);
}
