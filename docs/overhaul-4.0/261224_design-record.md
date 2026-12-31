# Overhaul 4.0: design record

The fourth major overhaul of this website, with changes to Portfolio Studio where the site depends on them. This record holds the design decisions, the reasoning behind them, and what is still undecided. It is updated until the overhaul is complete.

Last updated: 2026-12-30, about 10:45 PM Pacific. All times below are Pacific. The [overhaul plan](261224_overhaul-plan.md) gives the build order. Where the two differ, this record is newer.

## How to read and update this

- **Decided** means the owner chose it. A reason is given only where one was stated.
- **Open** means nothing has been chosen.
- **Suggested** means it was proposed to the owner and has not been accepted. Do not build it as if it were decided.
- **Judgment** marks an opinion that no cited source supports.
- To update: change the sections below, move items out of Open when the owner answers, add a line to the [log](#log), and set the date above. Keep this file free of private material: the repository is public.

## Where things stand

The owner approved building on Dec 25.

| Part | State |
|---|---|
| Home page stored as blocks and its section in Portfolio Studio ([PR 74](https://github.com/raisinbran/raisinbran.github.io/pull/74), [PR 91](https://github.com/raisinbran/raisinbran.github.io/pull/91)) | Merged |
| Site at the root address ([PR 92](https://github.com/raisinbran/raisinbran.github.io/pull/92)) | Merged, and the repository is renamed |
| Smaller Caltrain videos ([PR 95](https://github.com/raisinbran/raisinbran.github.io/pull/95)) | Merged |
| One projects catalog, one page template, one Projects section in Studio ([PR 96](https://github.com/raisinbran/raisinbran.github.io/pull/96), [PR 97](https://github.com/raisinbran/raisinbran.github.io/pull/97), [PR 99](https://github.com/raisinbran/raisinbran.github.io/pull/99)) | Merged |
| Video step in Studio ([PR 98](https://github.com/raisinbran/raisinbran.github.io/pull/98)) | Merged |
| Bookmark row, its behavior, loading bloom and logo bookmark ([PR 100](https://github.com/raisinbran/raisinbran.github.io/pull/100), [PR 101](https://github.com/raisinbran/raisinbran.github.io/pull/101), [PR 103](https://github.com/raisinbran/raisinbran.github.io/pull/103), [PR 104](https://github.com/raisinbran/raisinbran.github.io/pull/104)) | Live since the launch |
| Studio shows every change to a video or image, and lets the owner keep hidden data, choose protections and choose the size ([PR 109](https://github.com/raisinbran/raisinbran.github.io/pull/109), [PR 110](https://github.com/raisinbran/raisinbran.github.io/pull/110), [PR 111](https://github.com/raisinbran/raisinbran.github.io/pull/111), [PR 114](https://github.com/raisinbran/raisinbran.github.io/pull/114), [PR 115](https://github.com/raisinbran/raisinbran.github.io/pull/115), [PR 116](https://github.com/raisinbran/raisinbran.github.io/pull/116)) | PR 109 is merged. The rest are open, in that order. The review of PR 110 asked for one change, which is made. The rest are not reviewed |
| Watermarks on the six site videos ([PR 117](https://github.com/raisinbran/raisinbran.github.io/pull/117)) | Open. No review yet |
| Phone layout, tablet logo and the open bookmark after scrolling ([PR 112](https://github.com/raisinbran/raisinbran.github.io/pull/112)), and the shortened row growing on hover ([PR 113](https://github.com/raisinbran/raisinbran.github.io/pull/113)) | Live since the launch |
| Launch of the new home page, with the check for blank projects ([PR 123](https://github.com/raisinbran/raisinbran.github.io/pull/123)) | Merged and live on Dec 30, 9:22 PM |
| Archive projects open on the main page, and the old Engineering and Design addresses lead there ([PR 125](https://github.com/raisinbran/raisinbran.github.io/pull/125)) | Open. No review yet |
| Bookmark editing and dragged crops in Studio ([PR 118](https://github.com/raisinbran/raisinbran.github.io/pull/118)) | Open against the feature branch. No review yet |
| Moving content between projects in Studio ([PR 120](https://github.com/raisinbran/raisinbran.github.io/pull/120), [PR 121](https://github.com/raisinbran/raisinbran.github.io/pull/121)), and the gallery for adding files ([PR 122](https://github.com/raisinbran/raisinbran.github.io/pull/122)) | Open on top of PR 118, in that order. No review yet |
| Photography inside the main page | Not built. Being drawn |

### Decided, but not on the live site

The launch went out without these, and the owner was not told beforehand. Before any later launch or merge, name what is decided and not in it.

| What | State |
|---|---|
| Art and Industrial Design open on the main page, in the same layout as every project. Today their bookmarks lead to the old Design page, with a navigation bar and accordion strips | Built in [PR 125](https://github.com/raisinbran/raisinbran.github.io/pull/125) |
| The old project pages lead to the same project on the main page. "The old pages stay at their addresses" was a suggestion, never the owner's decision | Built in [PR 125](https://github.com/raisinbran/raisinbran.github.io/pull/125) |
| [Photography](#photography) on the main page, with everything decided for it: times of day as sub-bookmarks, no visible headings, tags in their own bar below, no Day, Dusk or Night tags, and a background that darkens from morning to night | Planned. Drawings first |
| No navigation bar on any page | Gone with [PR 125](https://github.com/raisinbran/raisinbran.github.io/pull/125), but for `photography.html`, which goes with Photography |
| The corner watermark on every video | Built in [PR 117](https://github.com/raisinbran/raisinbran.github.io/pull/117) |
| The tiled watermark on the photos already on the site, and the quieter corner mark on light ones | Studio can do it with [PR 115](https://github.com/raisinbran/raisinbran.github.io/pull/115). Converting the published photos again is not planned yet |
| Studio: exact changes to files, hidden data, protections, sizes, bookmark editing, and moving content between projects | Built in the open Studio pull requests above |

## Decided

### Direction

| Decision | Reason |
|---|---|
| The home page needs to change. | It looks sterile, and the shrunken banner photo seems extraneous and useless. |
| Design page work is near-archival and gets little weight. | It has had nothing new since 2018 or 2019 and is not representative of current work. |
| Older projects, especially before 2017, are not over-shown. | Same concern: they do not represent current work. |
| Caltrain must not take much space. It gets no wider bookmark than other projects. | It is not the latest project. |
| No banners or popups, consent banners included. | Standing rule for the site. |
| Proposals are backed by evidence or strong portfolios, and reference sites are judged on stated, objective criteria. | So that a direction does not rest on taste alone without saying so. |

### Page structure

| Decision | Reason |
|---|---|
| One main page of projects. | No separate reason stated. The case made: it puts projects one click from the front page and drops a page with nothing new. |
| Projects run from left to right, newest and most important first. | No reason stated. |
| Portfolio Studio can move projects between the main page and the archive, as an ongoing activity. | Which projects are current will keep changing. |
| Photography is part of that page, not a page of its own. This replaces the Dec 24 choice to keep it separate. Its page and the archive projects must look exactly like the rest of the main page (Dec 30). | "That was the purpose of the 4.0 overhaul." |
| The old project addresses lead to the main page, with the linked project open, wherever it is now (Dec 30). They show their own copy only where scripts are off. | Links to a project must survive its move between the current work and the archive. |
| Older work is grouped as "Archival Work", one slim bookmark per project. The name must be editable in Studio. "Before 2017" is not used. | Chosen over a grid of cards. "Before 2017" was never asked for. |
| "Archival Work" is a small label on the page's light background, with no strip of its own, on computers, tablets and phones (Dec 29). This replaces the dark strip asked for earlier that day. On a phone the icons took its place later on Dec 30: there the words are in the large picture when it shows an archive bookmark, and in what a screen reader says. | The dark one "calls too much attention to it". |
| Engineering, Photography and Archival Work have a slightly wider gap between them. | To show they are separate groups. |
| Every project's bookmark is equally wide, at every size and in every state but the open or chosen one (Dec 30). Photography is one and a half times as wide. The archive is as wide as a project on a phone and half as wide on a computer, or three quarters up to 1000 px wide, where half is too narrow for its label. | Uneven widths are "not acceptable design". Photography is the one exception, "to increase its visibility and make it obvious it's a different type of project". The archive may be thinner because it is "de-emphasized/outdated content". |
| A title on the row is level from a bookmark width of 123 px, so from a window about 1400 px wide, as before. Photography turns together with the projects. Chosen while building, not by the owner. | Even widths made the projects narrower, and sideways titles need a shade over the whole picture. |
| The Photography bookmark sits left of Archival Work. Its title has no arrow (Dec 29). | No reason stated. |
| Nothing blank and no placeholder is on the live site (Dec 29). A check stops a pull request in which an Active project has no title, picture or content, or still has placeholder text. | The owner's rule. New projects are Active by default, so an empty one could be published by accident. |
| No counts such as "8 pieces" or "8 projects". | Not liked. |

### Bookmarks

"Bookmarks" are the tall slices that select a project.

| Decision | Reason |
|---|---|
| One menu. A bookmark opens its project directly below. The old horizontal accordion strips go. | Having both at once did not make sense. |
| The open project's bookmark is wider than the others. | To make the selection stand out. |
| The project area is plain light, with no tone accent. | No reason stated. It was chosen over a suggested thin line in the project's color. |
| On scroll or after opening a bookmark, the bar stays at the top, shorter but looking like it did on first load, group titles included. This replaces the Dec 24 shrink to a narrow strip. Growing to full height on hover, also decided Dec 24, has not been withdrawn. | Keeping some height is more striking. |
| Nothing is behind the row but the page: no fill, no line, and none behind "Archival Work" (Dec 30). The bar that stays on scroll is the page's own white. On computers and tablets a thin line and a soft shadow set it apart from the page (Dec 30). The line is solid `#6c7174`, the gray that the bookmarks' edges have on white, so that the shadow doesn't darken it, and the open bookmark stays 16 px clear of the line. This replaces a fade of 24 px, tried on Dec 30, and the off-white fill and stripe before it. | The gray fill had not been asked for. The white keeps page content from showing through the gaps. The bar "still blends in with the content below". The fade began 8 px under the open bookmark, was short, and was white on a white page: "not happy with it". Of a line with a shadow, a floating panel and a long fade, the owner chose the first, "but increase the shadow a bit". Stripe's docs use such a line, and the Google Store such a shadow. |
| Every picture has a thin gray edge inside it, the same on computers and phones (Dec 30): 1 px of `rgba(10, 18, 23, .6)`, was .3. | The white picture ran into the page once the gray fill was gone. At .3 the edges "seem too light". The owner chose darker gray over thin black. |
| The open bookmark is slightly larger on the left, right and bottom, and has a drop shadow, not a light border. | Visitors need to tell it apart. |
| Changing the open bookmark is animated: one shrinks as the other grows. | The instant switch was not wanted. |
| Closed bookmarks' photos are grey until the pointer is over the bar. Titles are never grey. | To mark which bookmark is open. |
| The open bookmark's extra height stays modest (Dec 25). | The difference had become "a bit too much". |
| It must still stand out clearly after scrolling (Dec 28). Built as the same proportions as before scrolling: an eighth taller than the others, with a stronger shadow. On touch screens the closed photos are grey too. | After scrolling it was "barely distinguishable" and had "shrunk too much". |
| Bookmark titles are centered. | Some looked off center. |
| Titles are white on a dark shade, everywhere (Dec 29). | Chosen after both ways were [measured](#title-colors-measured) and drawn. |
| Photos resize with their bookmark on hover and click. When the whole bar changes height (on scroll, after choosing a project, or on returning home), they keep one zoom, centered, and smaller frames crop from the center. | No reason stated. |
| On the home row, hovering may zoom the photo, by exactly as much as its bookmark scales up (Dec 26). Built in the draft bookmark changes, at 2% on the home row. That size was chosen while building, not by the owner. | No reason stated. |
| The small title strip is an optional subtitle, edited in Studio. It shows no years. Caltrain's says "Caltrain" if anything. | No reason stated. |
| Bookmark titles and text can be changed in Studio. | No reason stated. |
| A project has one picture, its bookmark's. It comes from the files already imported into Studio. The separate cover and the Hero switch leave the screen (Dec 28). Projects without a bookmark picture start from their old cover. | The cover "should be matching the bookmark picture by default". One picture instead of two matching ones is **Suggested**, because the 4.0 page shows the cover nowhere. |
| The picture's preview in Studio shows the bookmark closed and open, and both move while it is dragged (Dec 28). | The open bookmark is wider. |

### Logo bookmark and home

The design was approved as final on Dec 26.

| Decision | Reason |
|---|---|
| There is no top navigation bar. A logo bookmark is first in the row, set apart by the same gap as the other groups, and is the home control. This replaces the navigation bar rulings of Dec 24 and 25. | **Suggested** reason, accepted with the design: an almost empty bar costs height. |
| Home, which is the first load at the root address or a click on the logo, has no project open and every bookmark extra tall and equal. | No reason stated. |
| The logo bookmark never widens or shows the active shadow. It is as tall as the row's resting height. | No reason stated. |
| The logo and name are both centered, and the name sits on the same line and margins as the other titles. | Mixed alignment looked like a mistake. |
| On a computer or tablet there is no large name above the row (Dec 29). The line "At the intersection of engineering and design..." stays and starts where the row does. Phones keep the name. | The name was there twice, in the heading and on the logo bookmark. |

Sizes in the approved drawing, 1440 px wide: the logo bookmark is 82 px wide with 10 px side margins, the name is 15 px bold on two lines, the grape logo is 56 px wide and balanced by visual weight, the fill is `#e9eef1` with a 1.5 px `#bdc8cf` inner border. The row is 420 px tall at home, and 232 px with a project open (262 px for the open one).

### Color

| Decision | Reason |
|---|---|
| The page stays light behind projects. It does not change color with the selected project. | No separate reason stated. The case made for light was that long text reads more easily on it. |

### Loading and phones

| Decision | Reason |
|---|---|
| The loading animation plays only when the main page loads, never when moving between bookmarks. | No reason stated. |
| A bloom of warm light crosses the bookmarks from the left. It is final. | Purpose of the light: "to add some personality to the website while trying to keep it somewhat subdued to enhance and complement, but not overwhelm, the website's experience." **Suggested** reason for this effect, which the owner agreed "does seem best": it reads most like real light and leaves photos sharp. |
| It takes 1.1 seconds. Earlier lengths were 1.8, at most 2, and 1.4 seconds. | No further reason stated. |
| It is smaller and dimmer than first drawn, in the softer orange of the split-tone wash. | The first bloom was too bright and huge. |
| The light is uneven enough not to look mechanical, with no swirling shapes. Its width varies by up to 20%. | It first looked too straight and even, then like computer animation. |
| Some bookmarks lag behind the light, by up to 25% of its time on one bookmark, and never run early. | No reason stated. |
| Titles uncover left to right, pixel by pixel, at the light's leaning trailing edge, with no delay or fade. | No reason stated. |
| Titles appear in the light's color and turn white over 0.2 seconds. | **Suggested**, and chosen over 0.15: at 0.15 the orange reads more like a thin edge than text cooling from the light. |
| A plain shimmer band is not used. | It looked goofy. The wish was for light like sun on a glossy print or on water. |
| On a phone, one line names the current project. Tapping it opens the menu over the page without pushing content down. | The menu should not take permanent space. |
| The phone has a character select screen (Dec 29): one large picture with the title, over a row of small tall ones. Tapping or sliding along the small ones changes the large one, and tapping the large one opens it. This replaces the list of one bookmark per row. | The list was "pretty sterile looking". The computer's row is good because it is "reminiscent of book bookmarks or of video game character selection screens". Chosen from two drawings. The other widened the tall bookmark under the finger. |
| With a project open on a phone, its bookmark stays on top between slivers of the others. Tapping anywhere on that line opens the same screen, smaller, over a dimmed page. The project has no box of its own (Dec 29). | Part of the chosen drawing. |
| Only one set of bookmarks is on the screen at a time on a phone (Dec 29). When the menu opens, the line's bookmarks grow into the menu's, and the bar shows the logo, the name and a close button. Closing reverses it. The way they grow, over about a third of a second, was chosen while building, not by the owner. | With the line still above it, the menu had two rows of the same bookmarks, which "could be confusing". |
| On a phone the name and the top bar are smaller (Dec 29). The name is 24 px on first load and in the open menu, was 35. The bar is 50 px tall, was 64, and its bookmarks 40, were 52. Sideways they are 46 and 36. The sizes were chosen while building, not by the owner. | "should be smaller, though that might make the shrunken bookmarks too small so it is a tossup". |
| The logo in the phone's bar is as large as at home (Dec 30). Its picture is 40 px, was 32, in the same 50 px bar. | It had "plenty of space around it". It had shrunk along with the bar for no other reason. |
| Project text on a phone is set tighter (Dec 30): lines 22 px apart, was 24, 8 px between paragraphs, was 12, and 5 px between short facts such as the year. An empty line in the text counts as 8 px. The sizes were chosen while building, not by the owner. It holds on the Engineering and Design pages too. | "The extra spacing uses valuable vertical space and its benefits are dubious." The longest project's text went from 732 to 636 px at 390 px wide. |
| No text on a phone is turned sideways (Dec 30). It holds for a phone held sideways too. The built page was checked at five phone sizes and has none, with a project open, in the menu and without the script. | Rotated text is "just not a thing in mobile design". |
| The small bookmarks on a phone carry no title, long or short (Dec 30). | A title only fits there sideways. |
| Each bookmark on a phone has a small icon of its own at the bottom (Dec 30): a train, a car, a peeler, an outlet, a surgical mask, a sombrero, a binder clip, a camera, a paintbrush and a pencil. They are simple, upright and drawn for this site, and the catalog names one for each project. A project without one gets a wrench, or a box in the archive. | The owner's idea, in place of text and the Archival Work label, and chosen over one icon per kind of work. The first car, peeler, mask and clip were a funnel, a fruit, a thermometer and a mug, which did not say what the project is. The train stands on a track with ties: without them the rails looked like slanted wheels. Redrawn once more the same day: the train has two front windows and a roof light, the peeler its blade between two arms, the clip its wire over the body, the camera rounder corners, and the paintbrush a handle on its center line. In the last round the peeler's blade became a single line, because the shape looked like a head and a tie, and the first outline of the paintbrush came back with its handle centered. The train and clip are accepted too. |
| The phone keeps one row of tall bookmarks that look alike (Dec 30). Two drawings with Photography wide on a second row were turned down. | They "disrupt the normal bookmark look". |
| On a phone the large picture changes by itself, once through the projects, until the first touch. It never does for visitors who ask for less motion. | The change is part of the chosen drawing. Stopping after one round was chosen while building, not by the owner. |
| No bookmark or menu may blend into what is behind it on a phone (Dec 29). Every picture has the thin gray edge of the computer version, and the menu is light, `#cfd9df`, over a dimmed page. The edge has a contrast of at least 4.9 at home and 4.0 in the menu (Dec 30). A lighter one had 2.0 and 1.7. The dark border before them had 17.9 and 12.5, and was withdrawn on Dec 30: "a dark thick black border". The list had 1.2 and 1.1. | The old menu "completely blends into the opened bookmark/project", and the list still had "issues with background and foreground colors blending together". |
| The phone follows every decision made for the computer, unless a reason is written here (Dec 29). See [phone and computer compared](#phone-and-computer-compared). | The owner should not have to find each difference. |
| On a phone, the logo sits beside that line and leads home. On first load it is beside the name, since there is no navigation bar there either. On a tablet, 721 px wide or more, it is a bookmark in the row, as on a computer. | Chosen on Dec 28 from pictures of both ways. **Suggested** reason: it matches the computer layout and leaves more room for the work. |

#### Phone and computer compared

Compared on Dec 29 on the real page, decision by decision, at 360, 390, 430, 820 and 1440 px wide, and again after the character select screen was built.

| Same as on a computer | |
|---|---|
| No navigation bar | The logo leads home, first beside the name and then beside the line |
| White titles on a dark shade, no arrow beside Photography | Every title is one size, light and not bold |
| Pictures of closed bookmarks are gray with a project open | In the line and in the menu |
| The chosen bookmark is larger than the others, with a shadow | In the row, the line and the menu |
| Everything starts and ends at the same two edges | Name, pictures, project and footer, 12 px from the screen's edge |
| A project's last photo fills the width | |

Different on purpose:

| On a phone | Reason |
|---|---|
| No "Archival Work" label in the row | An icon marks each bookmark, and the large picture has the words |
| Archive bookmarks are as wide as a project's | Half of it would be too thin to touch |
| The small pictures are gray on first load too, and have an icon and no title | The large picture shows the chosen one in color, with its title |
| A tap on a bookmark shows it, and a second tap opens it | The small pictures are for choosing |
| The menu has a light blue-gray background and the page behind it is dimmed | It covers a white page |
| The name is smaller than a project's heading | On a computer it is small too, on the logo bookmark |
| No loading light | Decided earlier |

| At 390 px wide | 844 px tall | 664 px tall, with the browser's bars |
|---|---|---|
| Name, large picture and small pictures end at | 721 px | 653 px |
| Line and open menu together | 480 px | 480 px |

The small pictures are at least 20 px wide with 4 px between them, down to a 320 px wide phone. With more projects than fit, from about twelve at 390 px, Photography and Archival Work move to a second line. Held sideways, the small pictures stand beside the large one. White titles have a contrast of at least 6.6 on the large picture and 5.3 in the line, even if a picture were pure white. 4.5 is the accessibility minimum.

#### Loading light effects, kept for reuse

The split-tone wash and film breath are not used here. They may be used later, here or in another project. No mockup is in this repository.

| Effect | How it looks | Standing |
|---|---|---|
| Edge-anchored bloom | A soft front of warm light crosses the photos, with a slight lens bend and faint glass streaks. The photo stays sharp. | Used here. |
| Split-tone highlight wash | A wash that is cool blue ahead and turns warm light orange behind. | Kept "in back pocket". |
| Film breath | No light shape. Each photo, left to right, starts brighter, soft and slightly enlarged, then settles. | Kept. **Suggested** reservation: it can pass for slow loading. |

Settings for reuse, from the Dec 26 mockups:

- Split-tone: hard-light blend, rgb(91,127,166) to rgb(232,168,92), core about 100 px and trail 150 px on a 1220 px row, peak alpha about 175 of 255.
- Film breath: brightness 1.45, blur 3 px, scale 1.03, settling over 0.7 seconds.

#### Final bloom settings

Values are for a row 1220 px wide, with `t` in seconds. The site scales positions and speed to the real width so the run stays 1.1 seconds.

- Light center `p(t) = -150 + 1370t + 28 sin(5.5t)`. No CSS easing. It starts when fonts are ready.
- Per bookmark: `t_b = t - late`, where `late` is `[0,0,.7,0,1,0,.45,.85,0,.3,.9,0,.6]` times 0.065. It draws while `0 < t_b < 1.1`.
- Shape: `u = x - p + bend - 0.35 (y - 130)`, with `bend = 55 ((y-110)/170)^2 + 36 (noise(x/240, y/130) - 0.5)`.
- With `G(d,w) = exp(-(d/w)^2)` and `wide = 1 + 0.2 noise(p/190, 4.2)`: core is `G(u, (62 + 16 noise(y/110, 3)) wide)`, tail is `G(u + 105 wide, 95 wide)`.
- Glass streaks: `ray = 0.5 + 0.5 sin((x + 0.55y + 22 noise(x/150, y/120)) / 17)`.
- Strength: `v = min(1, fade (0.8 + 0.4 noise(x/230, y/150)) (0.85 core + 0.4 tail) (0.93 + 0.07 ray))`, with `fade = min(1, 8 t_b, 6 (1.1 - t_b))`.
- Color rgb(214,122,70) to rgb(238,172,104) as `v` goes from 0 to 0.6, alpha `165 v / 255`.
- Drawn at quarter size, smoothed up, clipped to the photos below the 36 px title strip, screen blend.
- Photo under the light: 0.5 s ease-in-out, at 40% grayscale 0.2 and brightness 1.04, then back to rest. Delay is `max(0, time p reaches the bookmark's center - 0.2) + late`.
- Title edge: `x = p(t_b) - 70 - bend + 0.35 (y - 130)`. A gradient clipped to the text: white at `edge - 275 px`, rgb(240,190,135) at `edge - 151`, rgb(238,160,85) at `edge - 6`, clear at `edge + 4`. Sideways titles add 180 degrees to the angle.

The build must also keep titles readable without JavaScript, if the script fails and with reduced motion, and visible after the run, a resize or a hidden tab. Phones have no bloom unless asked, and without the script they show a plain list.

### Photography

| Decision | Reason |
|---|---|
| The Photography bookmark expands, animated, into time-of-day sub-bookmarks as tall as other enlarged bookmarks. The one in view activates as the visitor scrolls, and clicking one jumps to it. There may be more than three themes. | It fits Photography into the bookmark design and keeps one continuous run from day to night. |
| Photo sections have no visible headings. They exist only as targets for the sub-bookmarks. | No reason stated. |
| Tags filter the photos under the times of day. The Day, Dusk and Night tags are dropped. | They repeat the times. |
| Tag filters must not make the bookmarks shorter. They sit in their own floating bar just below, not touching. | The bookmarks should keep their height. |
| The background darkens from morning to night while scrolling, and starts at the site's default color. | The morning brown was not liked and reads as dusk. |

### Files that Studio converts

| Decision | Reason |
|---|---|
| Studio gets an established, non-AI way to make videos smaller, and ships ffmpeg for it. | Wanted: an established method. |
| Its windows show the exact changes to a file, above all resolution, bit rate and file size. | The menus should be transparent. |
| Resolution and frame rate are choices (Dec 28). Built with the earlier fixed values as defaults: 1280 px and 30 frames a second for videos, 1000 px for images. | They "should NOT be a forced change". |
| Sound is off by default in imported videos and can be kept. | No reason stated. |
| Hidden data can be kept, each kind with a one-sentence warning. Off by default was chosen while building. | The owner should have the option. |
| All videos on the site have at least the corner watermark. For each file, the owner can turn each protection on or off: corner watermark, tiled watermark, copyright, AI notice. | Wanted: the same protection for videos as for photos. |
| The corner watermark can go in any corner, bottom right by default. | One clip has another logo there, and the answer to that should be an option, not an exception. |
| The tiled watermark is "basically impossible to spot" at the size the Photography page shows, and "barely visible on closer look". It is measured against that, never chosen by eye. | Photos differ in brightness and color. |
| The corner watermark is quieter on light backgrounds, by one rule for every file. | It was "quite visible" on two clips with white backgrounds. |
| The re-encoded Caltrain clips are accepted. | Judged fine. |

Measured on Dec 28. 1 is the least that a practised observer can detect who knows where to look. The method is in `portfolio-studio/docs/testing.md`.

| Tiled watermark | At page size | Enlarged |
|---|---|---|
| 29 published photos | 0.65 typical, 1.06 highest | 1.04 typical, 1.62 highest |
| 6 site videos, playing | 0.47 to 1.16 | 0.8 to 2.1 |

Black, white and very dark areas cannot hold it. The corner watermark went from 19 to 11 on light photos, and stayed the same on dark ones.

### Launch

| Decision | Reason |
|---|---|
| The new main page can go live before the newer projects are filled in (Dec 29). This replaces the suggestion to wait for two of them. | No reason stated. |

### Web address

| Decision | Reason |
|---|---|
| The site is served at `raisinbran.github.io`, and `/design` links redirect there. | Removes `/design` from the address at no cost. |

No new repository named `design` should be created, because that would break the redirect from the old repository address.

### Home editor in Portfolio Studio

| Decision | Reason |
|---|---|
| Layout: block list on the left, the selected block's options on the right, and a small live preview. | Chosen from options shown. |
| The editor reuses existing Studio patterns where they help, and departs from them where needed. | It should not bend too far to the current interface. |

### Moving content in Portfolio Studio

| Decision | Reason |
|---|---|
| Every project is a small bookmark on top of the screen, all in view at once, with Photography among them. Below is only the open project's text, photos and videos (Dec 29). | Chosen from drawings. The scrolling that one long list and a board both needed was "kinda a turnoff". |
| Text, photos and videos move by dropping them on another bookmark. Dragging a bookmark moves the whole project, to the archive too. | Blocks should be "easily movable/draggable/transferrable". |
| Photos and videos are added from a separate gallery of the files already in Studio, which also imports new ones. | The way the owner knows it from other apps. |

Chosen while building, not by the owner:

- Holding items over a bookmark for half a second opens that project, so that they can go to an exact spot. "Move to…" does the same without dragging.
- A project's own fields open in a panel at the right with Details, and one item's fields with Edit….
- A text can stand anywhere among the photos, and then splits them into two galleries on the page.
- A photo needs a tag to move to Photography. Texts and videos cannot go there. Its caption is kept for a move back.

### Rules for Studio's screens

| Decision | Reason |
|---|---|
| No one-time exceptions or overrides. A case that needs something else becomes an option with a default. | The owner's rule for all of their apps. |
| Options of equal standing look equal: one text size and one box size. | The owner's rule for all of their apps. |
| In one row, labels share a line and controls share a line, switches included (Dec 29). | The Active switch was "totally misaligned with everything else in its row". |
| Every protection has a short description behind an (i) button, and warning icons are quiet. | The yellow ones were "rather conspicuous". |
| Crops are dragged, never typed. | Nobody should have to memorize a syntax. |
| On and off settings are switches (Dec 28). **Suggested**, and built: checkboxes stay where several items are picked from a set. | Switches are more intuitive to people used to phones. |
| The default choice in a photo or video window says "(rec)" (Dec 28). | The owner prefers it to "(default)", as in the owner's other apps. |
| A project is Active or not, in place of Unlist. New projects are Active (Dec 28). **Suggested**, and built: the same switch for photos. | An inactive project stays off the site. |
| Expanded is removed from the project page (Dec 28). | It has no meaning in the 4.0 layout. |
| Text fields are as wide as their content needs. | They took an entire row each. |
| A bookmark's texts have a letter count. Built as 44 for a main title, 36 for an archive one and 28 for a subtitle, measured at the narrowest sizes. It warns and never cuts. | Bookmarks have little room. |

### Privacy in this public repository

- Personal names appear only where the public site already shows them. Cover names in screenshots that go into the repository.
- A certain VK "MIXED" portfolio, used as a reference, is not identified.
- For newer projects, only public material or photos the owner may release are used. They are not named or located here.
- The owner fills in their missing text, dates and photos in Studio once it is ready.

## Open

| Question | State |
|---|---|
| Is the owner happy with the redrawn icons? | Built on Dec 30 and shown. A scalpel was tried for the warming pad and looks like a kitchen knife at that size. All but the peeler and the paintbrush are accepted, and those two are redrawn and shown. The choice of an icon in Studio is built, in PR 118. |
| Does the computer version get the same icons? | **Suggested:** no. Its bookmarks have their titles. |
| How wide is the bookmark bar? | Leaning slightly wider than the page content, so it does not blend in. Narrower is not ruled out. **Suggested:** wider. |
| Is there something better than sideways titles on slim bookmarks? | **Suggested:** keep them, and widen the one pointed at. |
| Should bookmarks have a shape, such as a notched ribbon? | **Suggested:** keep them square. |
| Are the photos at home in color? | Drawn in color, since nothing is selected. No answer yet. |
| Does a dark open bookmark blend into dark content below? | Raised. Height and shadow have been adjusted since. A thin light outline was proposed, and a white border was then rejected. |
| How does the Photography background get its colors? | It should follow the photos, perhaps as a moving average, and Spotify's album colors were raised as a model. **Suggested:** pick strong colors the way Android's Palette tool does, in the darker variant. It can work in the visitor's browser without Studio. |
| How can Studio releases that include ffmpeg be published? | [PR 98](https://github.com/raisinbran/raisinbran.github.io/pull/98) stops version tags from publishing a release until ffmpeg's complete source can go with it. **Suggested:** have the automated build make a small ffmpeg with only what is needed. |
| When is `npm ci` run in `portfolio-studio/` locally? | Approved on Dec 24, "potentially only after" the app is overhauled. On hold until then. |

### Title colors, measured

Measured on Dec 28 on the real page, before the choice of white on dark and with the earlier phone list, with the project's picture across each phone button and the same shade strength both ways. Contrast is taken at the weakest 1% of the area behind each title. 4.5 is the accessibility minimum.

| | White on dark | Dark on light |
|---|---|---|
| Lowest contrast, phone list | 5.7 | 6.7 |
| Lowest contrast, computer | 5.3 | 5.8 |
| Phone buttons that lose 40% or more of their side edges against the page | 0 of 10 | 5 of 10 |

Both are readable, and dark titles have slightly more contrast. A light shade makes pictures with a white background fade into the light page, so those buttons lose their shape.

Outside guidance does not name a winner:

- [Nielsen Norman Group on text over images](https://www.nngroup.com/articles/text-over-images/) asks for 4.5 to 1, for the hardest picture when pictures vary, and for a darker background behind white text.
- [Material Design's older imagery page](https://m1.material.io/style/imagery.html) suggests a dark shade of 20% to 40% or a light one of 40% to 60%, so a light one hides more of the picture.
- [Arup's project pages](https://www.arup.com/en-us/projects/design-projects/) avoid the question, with dark titles under the pictures.

## How the home page directions went

This is the path to the current prototype. The mockups were never on the live site.

1. **Banner and three options (Dec 23).** A: three big photos. B: one edge-to-edge photo. C: a wall of captioned work, the recommended one.
2. **Evidence check.** Sources support removing a decorative banner and showing labeled work early. They do not settle a layout, a number of pieces or a background color. Details and sources: [home page directions findings](../261223_home-page-directions-findings.md).
3. **Trimmed wall, six labeled tiles. Rejected** as "even more genericized". Three big photos and the wall of work had "some promise, but imperfect", and were not to be tunneled on.
4. **Five directions** built from things particular to the owner: reworked photos and wall, sketch beside built object, day-to-night slices, and a fantasy map.
5. **Design and pre-2017 work de-emphasized.** This dropped the directions that leaned on student work. Two replacements were shown: one led by transit work, one by two large photos.
6. **Caltrain kept small.** A layout that leaves room for newer projects was shown. It got no direct answer.
7. **Day-to-night slices** "actually seems pretty cool". A four-page prototype followed, then work on Engineering and Photography.
8. **Bookmarks and one main page (Dec 24).** The slices became the project menu, then the whole site's structure.
9. **Drawings for open choices (Dec 25).** Several rounds settled the bookmark bar and brought Photography onto the main page. Building began alongside.

## Outside references for the open-project design

Read while comparing the project area and long-project navigation:

- [A Spotify album page](https://open.spotify.com/album/0ETFjACtuP2ADo6LFhL6HN) tints its header, fades to a plain background for the long list, and keeps a slim title bar while scrolling.
- [Apple's color guidance](https://developer.apple.com/design/human-interface-guidelines/color) advises using color sparingly. It is about controls, not reading areas.
- [Nielsen Norman Group on sticky headers](https://www.nngroup.com/articles/sticky-headers/) advises keeping them small.

## Log

| Date | Change |
|---|---|
| 2026-12-24 | Record started. Covers Dec 23, 10:50 AM through Dec 24, 9 PM, plus the Home editor layout from Dec 22. |
| 2026-12-25 | Added one main page, the bookmark design, Photography on the main page, videos, and the state of the build. |
| 2026-12-26 | Added the loading light, the three effects, and the final logo bookmark and home state, which replace the navigation bar. |
| 2026-12-26 | Updated the state of the build, added the home row hover ruling, and added the questions the drafts raised about narrow screens and the name heading. |
| 2026-12-27 | The home row hover ruling is built in the drafts. Updated the video step and added the question about releases. |
| 2026-12-28 | Added where the logo goes on phones and tablets, which closes that open question. |
| 2026-12-28 | Added what Studio does to files, the watermark numbers, rules for Studio's screens, and the open bookmark after scrolling. Two new open questions: the phone list's fill and moving content. |
| 2026-12-28 | Added switches, "(rec)", Active, one picture per project and the closed and open preview. Added the measured title colors as an open question, and replaced the drawings for moving content. |
| 2026-12-28 | Updated the review state of the open Studio and bookmark changes. |
| 2026-12-29 | Decided: white titles with the picture across each phone button, and the bookmarks-on-top screen for moving content. Both are built. |
| 2026-12-29 | Added the dark Archival Work strip and the rule for rows in Studio. Opened the phone version again, and the picture and cards at launch. |
| 2026-12-29 | Decided: the phone keeps its list, shorter and apart from the page; the launch does not wait for newer projects; nothing blank on the live site. Added the comparison of phone and computer. |
| 2026-12-29 | Decided: no large name above the row on computers and tablets. Opened the phone layout again, with two new drawings and measured edges. |
| 2026-12-29 | The dark Archival Work strip is withdrawn, and the light label is back. |
| 2026-12-29 | Decided: character select on phones, with Archival Work below its bookmarks. It is built, and the comparison of phone and computer is redone. Two open questions close. |
| 2026-12-29 | Decided: one set of bookmarks at a time on a phone. The open menu's bar shows the name and a close button. |
| 2026-12-29 | Decided: a smaller name and top bar on phones. New open question: titles on the small bookmarks. |
| 2026-12-30 | Decided for phones: the Archival Work label inside the row, tighter project text, the logo in the bar as large as at home, and no full titles on the small bookmarks. Open: short titles, and how Photography stands out. |
| 2026-12-30 | Decided for phones: no sideways text, no titles on the small bookmarks, and one row that keeps the bookmark look. The question about short titles closes. Icons are drawn for how Photography stands out. |
| 2026-12-30 | Decided: an icon on each phone bookmark, and even widths on every screen, with Photography at one and a half. Both are built. The question of how Photography stands out closes. |
| 2026-12-30 | Decided: nothing behind the bookmark row, one thin gray edge on every picture on computers and phones, and a fade below the bar on scroll. The dark border on phones is withdrawn. |
| 2026-12-30 | Decided: a line and a soft shadow under the bar on scroll in place of the fade, and a darker gray edge on every picture. Both are built. |
| 2026-12-30 | The new main page is live. Added the list of what is decided and not live, after the owner found Photography and the archive on their old pages. Closed the questions about the large picture and cards, title strips, and links to one project. Marked the replaced parts of the plan. |
