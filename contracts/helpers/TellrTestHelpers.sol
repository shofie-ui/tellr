// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../TellrToken.sol";
import "../TellrAds.sol";
import "../TellrChapters.sol";

/// Test helper: acts as a reader that holds TELLR and unlocks chapters.
contract ReaderBot {
    function unlock(TellrToken t, TellrChapters ch, uint256 id) external {
        t.approve(address(ch), ch.CHAPTER_PRICE());
        ch.unlockChapter(id);
    }
}

/// Test helper: tries to confirm a view without being the validator (like a bot).
contract FakeValidator {
    function tryConfirm(TellrAds ads, uint256 id, address reader, bytes32 viewId) external {
        ads.confirmView(id, reader, viewId);
    }
}
