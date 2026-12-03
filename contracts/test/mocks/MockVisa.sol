// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract MockVisa {
    mapping(uint256 => uint8) public tiers;
    bool public broken;

    function setTier(uint256 id, uint8 t) external {
        tiers[id] = t;
    }

    function setBroken(bool b) external {
        broken = b;
    }

    function getTier(uint256 id) external view returns (uint8) {
        require(!broken, "visa down");
        return tiers[id];
    }
}
