// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title TellrAds
/// @notice Holds a brand's ad budget (escrow) and pays only for views
/// that the Tellr validator confirms as real.
/// 1 real view = 2 TELLR (Rp20): 70% to the reader, 30% to Tellr.
contract TellrAds {
    IERC20 public immutable token;
    address public owner;
    address public validator; // the Tellr bot-check system
    address public treasury;  // Tellr's wallet

    uint256 public constant PRICE_PER_VIEW = 2e18; // 2 TELLR
    uint256 public constant READER_SHARE = 70;     // percent

    struct Campaign {
        address brand;
        uint256 viewsLeft;
        bool open;
    }

    uint256 public campaignCount;
    mapping(uint256 => Campaign) public campaigns;
    mapping(bytes32 => bool) public viewPaid; // each view ID is paid once

    event CampaignCreated(uint256 indexed id, address indexed brand, uint256 views, uint256 budget);
    event ViewPaid(uint256 indexed id, bytes32 indexed viewId, address indexed reader, uint256 toReader, uint256 toTellr);
    event CampaignClosed(uint256 indexed id, uint256 refund);
    event ValidatorChanged(address validator);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyValidator() {
        require(msg.sender == validator, "Not validator");
        _;
    }

    constructor(address tokenAddress, address validatorAddress, address treasuryAddress) {
        token = IERC20(tokenAddress);
        owner = msg.sender;
        validator = validatorAddress;
        treasury = treasuryAddress;
    }

    /// @notice Brand locks budget for a number of views.
    /// The brand must first call token.approve(thisContract, views * 2 TELLR).
    function createCampaign(uint256 views) external returns (uint256 id) {
        require(views > 0, "Views must be > 0");
        uint256 budget = views * PRICE_PER_VIEW;
        require(token.transferFrom(msg.sender, address(this), budget), "Transfer failed");
        id = ++campaignCount;
        campaigns[id] = Campaign(msg.sender, views, true);
        emit CampaignCreated(id, msg.sender, views, budget);
    }

    /// @notice Validator confirms one real view. This is the validation step:
    /// only the validator can call it, and each viewId can be paid only once.
    function confirmView(uint256 id, address reader, bytes32 viewId) external onlyValidator {
        Campaign storage c = campaigns[id];
        require(c.open, "Campaign closed");
        require(c.viewsLeft > 0, "No views left");
        require(!viewPaid[viewId], "View already paid");
        require(reader != address(0), "Bad reader");

        viewPaid[viewId] = true;
        c.viewsLeft -= 1;

        uint256 toReader = (PRICE_PER_VIEW * READER_SHARE) / 100; // 1.4 TELLR
        uint256 toTellr = PRICE_PER_VIEW - toReader;              // 0.6 TELLR
        require(token.transfer(reader, toReader), "Pay reader failed");
        require(token.transfer(treasury, toTellr), "Pay Tellr failed");
        emit ViewPaid(id, viewId, reader, toReader, toTellr);
    }

    /// @notice Brand closes a campaign and gets back the money for unused views
    /// (for example, views that were rejected as bots).
    function closeCampaign(uint256 id) external {
        Campaign storage c = campaigns[id];
        require(msg.sender == c.brand, "Not your campaign");
        require(c.open, "Already closed");
        c.open = false;
        uint256 refund = c.viewsLeft * PRICE_PER_VIEW;
        c.viewsLeft = 0;
        if (refund > 0) require(token.transfer(c.brand, refund), "Refund failed");
        emit CampaignClosed(id, refund);
    }

    function setValidator(address newValidator) external onlyOwner {
        validator = newValidator;
        emit ValidatorChanged(newValidator);
    }
}
