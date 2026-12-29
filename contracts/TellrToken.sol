// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title TellrToken (TELLR)
/// @notice Token for the Tellr reading app. Fixed supply of 1,000,000,000 TELLR.
/// No new tokens can ever be created after deployment.
/// Illustrative price: 1 TELLR = Rp10, so 1 ETH = 2,800,000 TELLR.
contract TellrToken is ERC20 {
    uint256 public constant TOTAL_SUPPLY = 1_000_000_000 * 1e18;

    /// @param publicSale   receives 55% (public sale)
    /// @param liquidity    receives 15% (exchange stock)
    /// @param operations   receives 15% (app costs, bot checks, backup fund)
    /// @param team         receives 15% (should be a 2-year lock contract)
    constructor(
        address publicSale,
        address liquidity,
        address operations,
        address team
    ) ERC20("Tellr", "TELLR") {
        _mint(publicSale, (TOTAL_SUPPLY * 55) / 100);
        _mint(liquidity, (TOTAL_SUPPLY * 15) / 100);
        _mint(operations, (TOTAL_SUPPLY * 15) / 100);
        _mint(team, (TOTAL_SUPPLY * 15) / 100);
    }
}
