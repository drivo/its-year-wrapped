# Where the film goes

Ask where the film will be published before you write the story: the shape changes how much fits on the page. Then pass the channel to `check`, `stills`, `build` and `render` with `--for`, or put `"channel": "linkedin"` in the story.

| `--for` | Shape | Size | What changes |
|---|---|---|---|
| `linkedin` | `card`, 2:3 | 1080 x 1620 | the size of the card in the phone app, so nothing is cut. Words stay between 230 and 1440 px, clear of the name on top and of the text of the post at the foot |
| `instagram`, `facebook`, `stories`, `tiktok`, `shorts` | `reel`, 9:16 | 1080 x 1920 | words, names and signature stay out of the top 15% and the bottom 25%, where the app writes its own things |
| `x` | `square`, 1:1 | 1080 x 1080 | the least room: two lines a scene |
| `youtube`, `slides` | `wide`, 16:9 | 1920 x 1080 | words on the left, picture on the right. For an all-hands too |
| nothing | `vertical`, 9:16 | 1080 x 1920 | the whole page is used. For a phone at full screen with no app around it, such as a file sent in a chat |

The name of a shape works too: `--for square`. There is also `portrait`, 4:5, 1080 x 1350, which uses the whole page: for places that show it with nothing on top.

**More than one channel.** Render once for each, from the same story and kit, and name the files after the channel: `-o film-linkedin.mp4`, `-o film-tiktok.mp4`. Look at the stills of each one: a line that fits in one shape can be too much in another. Do not crop or pad a finished film to change its shape.

## What LinkedIn does to a tall video

- **In the phone app** the feed shows it in a 2:3 card. A 9:16 film loses about 150 px at the top and 150 at the foot, and then the name of the author covers the next 200 px and the first lines of the post the last 180. A title at the top of a 9:16 film disappears.
- **On a computer** it sits inside a wide box, in the preview of the post too, with bars at the sides. They are the page, not the file, and only a wide film has none, but that one is small on a phone. Tell the person before they publish, so they do not think that the file is wrong.

If the person already has a 9:16 film, make it again with `--for linkedin`: cutting it would cut the words.

## How sure this is

Checked in December 2026. Channels change: if the person needs certainty, open the page of the channel, or try an upload.

- **LinkedIn**: the 2:3 card and the covered zones were measured on screenshots of the app on one iPhone, with the posts of a person and of a company. LinkedIn does not document them, and other phones may differ. Officially it accepts from 1:2.4 to 2.4:1 ([specifications for Pages](https://www.linkedin.com/help/linkedin/answer/a1311816)) and recommends 4:5 among the vertical shapes for *ads* ([video ads](https://www.linkedin.com/help/linkedin/answer/a424737)). The words here stay visible in a 4:5 crop too.
- **Instagram, Facebook, TikTok, Shorts**: 9:16 at 1080 x 1920 is what the guides agree on ([Sprout Social](https://sproutsocial.com/insights/social-media-video-specs-guide/)). Instagram can show a reel cut to 4:5 in the feed, and to 3:4 in the profile: the words stay inside both.
- **The zones to keep clear**: no channel publishes them for normal posts. The figures here follow [a cautious guide](https://reap.video/blog/short-form-video-safe-zones). For a paid ad on Meta the bottom 35% must be free: here it is 25%, so check the ad preview.
- **X**: guides list 16:9, 9:16 and 1:1 without a favourite. Square is a choice made here.
