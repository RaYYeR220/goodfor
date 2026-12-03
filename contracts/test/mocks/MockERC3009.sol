// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @dev Minimal stand-in for USD₮ on Celo: a fixed EIP-712 domain and a settable authorization state.
contract MockERC3009 {
    bytes32 public immutable DOMAIN_SEPARATOR;
    mapping(address => mapping(bytes32 => bool)) public authorizationState;

    constructor(string memory name, string memory version) {
        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes(name)),
                keccak256(bytes(version)),
                block.chainid,
                address(this)
            )
        );
    }

    function markUsed(address authorizer, bytes32 nonce) external {
        authorizationState[authorizer][nonce] = true;
    }
}
