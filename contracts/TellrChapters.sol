// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title TellrChapters
/// @notice Writers register chapters (the hash of the text is proof of ownership).
/// Readers unlock a chapter for 7 TELLR (Rp70): 90% to the writer, 10% to Tellr.
contract TellrChapters {
    IERC20 public immutable token;
    address public treasury;

    uint256 public constant CHAPTER_PRICE = 7e18; // 7 TELLR = 5 ads
    uint256 public constant WRITER_SHARE = 90;    // percent

    struct Chapter {
        address writer;
        bytes32 contentHash;
        uint256 registeredAt;
    }

    uint256 public chapterCount;
    mapping(uint256 => Chapter) public chapters;
    mapping(bytes32 => bool) public hashUsed;
    mapping(uint256 => mapping(address => bool)) public unlocked;

    event ChapterRegistered(uint256 indexed id, address indexed writer, bytes32 contentHash);
    event ChapterUnlocked(uint256 indexed id, address indexed reader, uint256 toWriter, uint256 toTellr);

    constructor(address tokenAddress, address treasuryAddress) {
        token = IERC20(tokenAddress);
        treasury = treasuryAddress;
    }

    /// @notice Writer registers a chapter. The same text cannot be registered twice,
    /// so a copied story is rejected.
    function registerChapter(bytes32 contentHash) external returns (uint256 id) {
        require(contentHash != bytes32(0), "Empty hash");
        require(!hashUsed[contentHash], "Already registered");
        hashUsed[contentHash] = true;
        id = ++chapterCount;
        chapters[id] = Chapter(msg.sender, contentHash, block.timestamp);
        emit ChapterRegistered(id, msg.sender, contentHash);
    }

    /// @notice Reader unlocks a chapter.
    /// The reader must first call token.approve(thisContract, 7 TELLR).
    function unlockChapter(uint256 id) external {
        Chapter storage ch = chapters[id];
        require(ch.writer != address(0), "No such chapter");
        require(!unlocked[id][msg.sender], "Already unlocked");
        unlocked[id][msg.sender] = true;

        uint256 toWriter = (CHAPTER_PRICE * WRITER_SHARE) / 100; // 6.3 TELLR
        uint256 toTellr = CHAPTER_PRICE - toWriter;              // 0.7 TELLR
        require(token.transferFrom(msg.sender, ch.writer, toWriter), "Pay writer failed");
        require(token.transferFrom(msg.sender, treasury, toTellr), "Pay Tellr failed");
        emit ChapterUnlocked(id, msg.sender, toWriter, toTellr);
    }
}
