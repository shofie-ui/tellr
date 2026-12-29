// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "remix_tests.sol";
import "../contracts/TellrToken.sol";
import "../contracts/TellrAds.sol";
import "../contracts/TellrChapters.sol";
import "../contracts/helpers/TellrTestHelpers.sol";

/// This test contract plays the brand, the validator and the writer.
contract TellrTest {
    TellrToken token;
    TellrAds ads;
    TellrChapters chapters;
    ReaderBot reader;
    FakeValidator faker;
    address treasury = address(0x7E11);
    uint256 campaignId;
    uint256 chapterId;

    function beforeAll() public {
        token = new TellrToken(address(this), address(this), address(this), address(this));
        ads = new TellrAds(address(token), address(this), treasury);
        chapters = new TellrChapters(address(token), treasury);
        reader = new ReaderBot();
        faker = new FakeValidator();
    }

    function testSupplyIsOneBillion() public {
        Assert.equal(token.totalSupply(), 1_000_000_000 * 1e18, "Supply should be 1 billion TELLR");
    }

    function testBrandLocksBudgetFor5Ads() public {
        token.approve(address(ads), 10e18);
        campaignId = ads.createCampaign(5);
        Assert.equal(token.balanceOf(address(ads)), 10e18, "10 TELLR (Rp100) should be locked");
    }

    function testRealViewPays70to30() public {
        ads.confirmView(campaignId, address(reader), keccak256("view-1"));
        Assert.equal(token.balanceOf(address(reader)), 1.4e18, "Reader should get 1.4 TELLR");
        Assert.equal(token.balanceOf(treasury), 0.6e18, "Tellr should get 0.6 TELLR");
    }

    function testSameViewCannotBePaidTwice() public {
        try ads.confirmView(campaignId, address(reader), keccak256("view-1")) {
            Assert.ok(false, "Double payment should fail");
        } catch Error(string memory reason) {
            Assert.equal(reason, "View already paid", "Wrong error");
        }
    }

    function testFakeValidatorIsRejected() public {
        try faker.tryConfirm(ads, campaignId, address(reader), keccak256("bot-view")) {
            Assert.ok(false, "Bot / fake validator should fail");
        } catch Error(string memory reason) {
            Assert.equal(reason, "Not validator", "Wrong error");
        }
    }

    function testFiveAdsGive7Tellr() public {
        ads.confirmView(campaignId, address(reader), keccak256("view-2"));
        ads.confirmView(campaignId, address(reader), keccak256("view-3"));
        ads.confirmView(campaignId, address(reader), keccak256("view-4"));
        ads.confirmView(campaignId, address(reader), keccak256("view-5"));
        Assert.equal(token.balanceOf(address(reader)), 7e18, "Reader should have 7 TELLR after 5 ads");
        Assert.equal(token.balanceOf(treasury), 3e18, "Tellr should have 3 TELLR from ads");
    }

    function testCopiedStoryIsRejected() public {
        chapterId = chapters.registerChapter(keccak256("Chapter 13 text"));
        try chapters.registerChapter(keccak256("Chapter 13 text")) {
            Assert.ok(false, "Same text should not register twice");
        } catch Error(string memory reason) {
            Assert.equal(reason, "Already registered", "Wrong error");
        }
    }

    function testUnlockPays90to10() public {
        uint256 writerBefore = token.balanceOf(address(this));
        reader.unlock(token, chapters, chapterId);
        Assert.equal(token.balanceOf(address(this)) - writerBefore, 6.3e18, "Writer should get 6.3 TELLR");
        Assert.equal(token.balanceOf(treasury), 3.7e18, "Tellr total should be 3.7 TELLR (3 + 0.7)");
        Assert.equal(token.balanceOf(address(reader)), 0, "Reader spent all 7 TELLR");
        Assert.ok(chapters.unlocked(chapterId, address(reader)), "Chapter should be unlocked");
    }
}
