# Design rules

The authority for every interface in this project. Skills and tools (impeccable, Emil's motion pass, any library) work inside these rules, and the rules win any conflict. They exist because builds kept starting as a desktop picture, repaired for phones afterwards, and drifting towards a generic look.

**Never design on assumptions.** Design with the real data's actual shape and lengths, check every change rendered at 375 and 1440 px before calling it done, and ask the builder when a choice is theirs. A screen judged from code or from a description hasn't been checked.

The rules come in three parts, so an implementation preference is never mistaken for a UX principle:

1. **Product and UX:** what makes the product useful, understandable and trustworthy.
2. **Visual system:** what makes it coherent and recognisably itself.
3. **Engineering:** how it's built to work on every screen, and how that's verified.

**Exceptions.** The rules and tokens are the default. An exception is allowed when the product, accessibility or usability needs it: a trading screen denser than a landing page, a full-bleed image in `vw`. Make it deliberately, and record it in `docs/DECISIONS.md` with the reason. An exception nobody wrote down is a defect.

---

## Part 1 · Product and UX

### 1. Purpose and structure

*Why: a judge or user who can't tell what a screen is for leaves.*

- **Every screen has one primary objective,** and one primary action, which is visually obvious. Secondary actions are reachable but never compete with it.
- **Related information is grouped,** and navigation follows the product's structure, kept shallow.
- **Forms ask only what the task needs.**
- **Destructive actions state their consequence** before they run, and every failed action offers a way to recover.
- **Onboarding is the product working, not a tour.** A first-time visitor reaches the core value unaided in under a minute: the product shows something real before it asks for anything, and an account, a wallet or a key is requested only at the step that needs it. The first-run state teaches by doing (a real example, a pre-filled first action) instead of a carousel of tips. Test it on someone from the real audience first (a trader, a developer, a parent, whoever the product serves), then on a cold judge, and note where each hesitated.

### 2. Trust and transactional integrity

*Why: in payments, chains and agents, a status that's wrong is worse than a slow one. This applies the truth rules to the interface.*

- **Never show an unconfirmed transaction as done.** Pending, confirmed, failed, refused and reversed are distinct states, each with its own word and shape.
- **Optimistic UI is for interface feedback, never for settlement.** A pressed button responds at once; a payment says "pending" until the chain or the processor confirms it.
- **Show what was signed and when:** the transaction ID linked to its explorer, the timestamp, and the amount.
- **Fees and totals are shown before confirmation,** and estimated values are labelled as estimates.
- **Observed and computed values look different.** A value read from a real source (a transaction, a database row, a measurement) and one the product simulated, predicted or generated are distinct visual states, each labelled, so nobody mistakes a forecast for a fact. When they're shown as a pair, the observed value comes first and the computed one after it, aligned so the difference reads at a glance, and the difference itself is named (BREAKS, CHANGED, +12%).
- **Data says how fresh it is.** A value read from a source carries when it was read, and stale or unavailable data says so instead of showing the last number as current.

### 3. Content and microcopy

*Why: generated interfaces default to vague copy, and vague copy reads as unfinished.*

- **Buttons name the action:** "Pay 3 freelancers", not "Submit".
- **Errors say what happened and what to do next,** in plain words, never a raw code alone.
- **Empty states say what the user can do,** with the action to do it.
- **One term per concept** across the whole product: if it's a "payslip" on one screen, it's never an "invoice" on another.
- **Status words are unambiguous:** "Paid", "Refused: payee not on payslip", never "Done" or "Error".
- **The voice comes from the product's world,** like its type: a ledger's dry precision, a departure board's terse capitals, a game's play. Generated copy has a voice of its own, and it reads as unchosen: "Unlock", "Seamless", "Empower", "Supercharge", "Built for X", "The future of Y", "Say goodbye to…", three-adjective taglines. Say the specific thing instead. Write the hero line and the empty states in the product's voice first, then check every screen against them.

### 4. Data and numbers

*Why: fintech, chain and developer products live or die on whether numbers can be read and trusted.*

- **Every value carries its unit and currency,** with consistent precision per kind of value, formatted with `Intl.NumberFormat`.
- **Positive and negative are distinguishable without colour:** a sign, an arrow or a word.
- **Large numbers stay readable:** grouping separators, `tabular-nums`, and compact forms (1.2M) only where precision doesn't matter.
- **Charts earn their place:** each one answers a question the user has. Never add a chart to fill space.
- **Report measured performance as a distribution, with its sample size:** the median and the 90th percentile over n runs ("median 1.2 s, 9 in 10 within 1.8 s, 126 runs"), never a single best run.
- **Charts are designed, not defaulted.** A chart library's out-of-the-box look (its palette, rounded bars, gridlines everywhere, a legend for one series) is as recognisable as a UI kit's. Use the product's tokens, label the line directly instead of a legend, keep only the gridlines that help read a value, and follow the `dataviz` skill.
- **Tables sort where users need to compare,** and on phones they become a scroll container or a stacked list, chosen per table.

### 5. Accessibility

*Why: an interface people can't operate isn't finished, and judges notice broken keyboard flow and unreadable text.*

- **Contrast meets WCAG 2.2 AA:** 4.5:1 for normal text, 3:1 for large text (24 px, or about 18.7 px bold), and 3:1 for essential non-text elements: borders that identify a control, state icons, focus rings. Decorative dividers are exempt.
- **Colour is never the only signal.** A state carries a word or an icon as well (REFUSED, PAID, HELD).
- **Everything works by keyboard,** in a logical order, with a visible `:focus-visible` ring.
- **Controls have names** (visible text or `aria-label`), and images have useful `alt`, or empty `alt` when decorative.
- **Never block zoom.** The viewport tag is `width=device-width, initial-scale=1`. Never use `maximum-scale=1` or `user-scalable=no`.
- **Screen readers get the product, not just the page.** The signature component has a text equivalent: a real table, a labelled list or a summary sentence, and live values announce through a polite live region. Check it once with VoiceOver (Cmd+F5) on the core flow.
- **Motion respects `prefers-reduced-motion`,** and nothing flashes more than three times a second.
- **Automated checks are a floor:** axe-core reports no critical or serious violations on every route a judge can reach (Lighthouse's accessibility audit, the axe DevTools extension, or an `@axe-core/playwright` test). Automated tools catch only part of what's wrong, so the keyboard and screen-reader passes above still run by hand.

---

## Part 2 · Visual system

### 6. Identity

*Why: a responsive, accessible interface can still look like every other entry. Identity is what a judge remembers.*

- **Set the direction before building screens:** the product's world, type, palette and material, chosen for this product ([interface.md](interface.md) covers how).
- **Draw the signature component for this product,** never as a generic card. The domain's notation (a payslip, a departure board, a dial) is one strong source, not a requirement: the signature can equally be a single huge number, a map, a timeline, a conversation, a sound or a scene. Choose the form that makes this thesis visible. To tell a fresh form from a habit: if the builder's last two signatures were documents or instruments, a third needs a written reason in DECISIONS.
- **Craft, not defaults.** Glass, gradients, 3D, texture and depth are welcome as materials, used with an idea: glass as a lens over real imagery or bending type, gradients drawn from light and photography, 3D objects with real presence. The failure is the default version: a purple blob behind a headline, frosted cards everywhere, a card grid nobody designed.
- **References inform decisions; they're never copied.**
- **The best choice wins, familiar or not.** A default is a choice nobody made, not a choice that happens to be common. Inter, Geist, a grotesque with a mono, a white ground, a blue accent, a card grid, a top navbar: each is wrong as a reflex and right when it wins. Decide by rendering it on the real component beside genuine alternatives. If the familiar option is best for this product, use it with confidence and record why in DECISIONS. Never pick something unusual just to avoid looking generated: strange for its own sake is another default.
- **The range is open.** These rules guard quality (readable, usable, honest, fast); they never prescribe a look. Restraint and maximalism, minimal and immersive, quiet and loud are all valid when chosen for the product. Nothing here is a template: not the starter's page, not past projects, not the references.
- **Layouts worth reaching for:**
  - editorial and magazine compositions, asymmetric and broken grids;
  - layered and overlapping elements, full-bleed and edge-to-edge sections, split screens;
  - sticky scrollytelling, horizontal passages;
  - a canvas or WebGL scene as the page itself;
  - navigation shaped for this product where that helps, such as a notched tab or a command bar; a plain top navbar is right when it's simply the clearest.
- **Icons are chosen, drawn or left out.** One stock set at one stroke weight on every control (Lucide's look) is now a generated signature. Pick a set whose weight and corners match the type, draw the few that carry identity (the signature component's states, the logo, the empty states), and use a word where a word is clearer. Fewer, better icons beat one on every button.
- **Imagery comes from the product's world.** The image defaults are generic: unrelated 3D blobs and abstract shapes, stock avatars, gradients standing in for illustration, a hero render that could sit on any site. Use the product's real artefacts and captures first. Generated or rendered imagery is welcome when it's made for this product: **a bespoke object set** (one object per feature, in one material recipe, one camera angle and one light, the logo on every piece, as YAKUSOKU's safe, ballot box, stamp and receipt printer are) is among the strongest identity tools there is, and can serve as hero, section art and icons at once. See interface.md, "Generated assets".
- **Conventions for usability, identity for expression.** Navigation, tabs, forms, tables and dialogs work the way people already know, because familiarity is usability, and for money products it reads as trust. Spend the identity budget where it shows: the signature component, the imagery, the type, the voice and the decisive moment. Don't reinvent a control to look different.
- **Bespoke components over library defaults:** the signature component, and also the tables, forms, charts, navigation, empty states and receipts, drawn for this product. A library supplies behaviour and accessibility; the look is yours.

### 7. Type

*Why: type is the cheapest, strongest identity a product has, and the default (a grotesque sans plus a monospace) is what every generated interface already uses. And a fixed scale breaks phones or wastes desktops.*

**Direction: choose a voice, then a pairing.**

- **Start from the domain's voice, not a font list.** Signage and departures suggest a condensed industrial face. Ledgers, payslips and contracts suggest a document serif. Care and consumer products suggest a humanist face. Monospace belongs only where values really are code, hashes or aligned data.
- **Familiar faces compete on merit.** Treat the two halves separately. A mono for values that really are code, hashes or aligned data is earned on its own. The face for everything else is the open decision: a grotesque is the generated default, so it's never the starting assumption. Render it beside alternatives on the real component, including at least one with no grotesque at all (a serif, a humanist face, a mono superfamily's proportional cut). If the grotesque still wins, use it and record why in DECISIONS. A product whose home is the terminal may be set entirely in a mono superfamily (a proportional cut for prose where one exists); that's a real alternative, not a grotesque, and it also needs its reason recorded.
- **Use the expressive moves deliberately:**
  - real contrast of scale (a display size several times the body);
  - weight contrast, or a serif display over sans text;
  - variable axes (width, optical size, weight);
  - case and tracking for labels;
  - true italics;
  - numerals as the hero: large tabular figures, old-style figures in prose.
- **The display face is recognisable at thumbnail size,** in the link preview and the gallery.
- **As many families as the direction needs, each with a job.** Usually two; more is fine when each earns its place. Self-host them (`next/font`), from an open licence (Google Fonts' OFL) or a free commercial one (Fontshare). Record the source and licence in DECISIONS.

**Mechanics**

- **Sizes are rem, made fluid with `clamp(min, preferred, max)`.** The min is the phone size, the max is the desktop size, and both are rem.
- **The scale is small and named:** display, h1, h2, h3, lede, body, small, label. Components use the names, never ad-hoc sizes.
- **Body text is at least 1rem (16 px) on phones,** and inputs too, or iOS zooms the page on focus. Supporting text stays at 0.875rem or more, and only a few labels go down to 0.75rem.
- **Text people must read fits the phone:** a headline lands around 2.25–3rem at 375 px, in four lines or fewer. Type used as a graphic (a giant numeral, a wordmark, a word that bleeds off the edge) can be far larger, as long as the primary action stays on the first screen.
- **Line height tightens as size grows:** around 1.5 for body, 1.1–1.2 for headlines.

### 8. Colour

*Why: near-white with one blue or purple accent is the generated default. A palette drawn from the product's world is identity a judge sees before reading a word. Underneath, semantic tokens keep meaning consistent.*

**Direction: a palette from the product's world.**

- **Derive the palette from the domain's material and place,** never from a UI kit: a document's paper and ink, an industry's signal colour (aviation amber, ledger green), a city at a time of day, a mineral, a fabric. Blue and purple are welcome when they win on merit (section 6), with the reason in DECISIONS.
- **A sponsor's brand colours are an option, not an obligation:** a nod can signal fit to the sponsor's judges, but the palette stays the product's own.
- **The ground is a choice.** Paper, stone, ink, night or a full colour field, not white by default. At least one explored palette isn't on a white ground.
- **Neutrals carry the palette's hue.** Greys are tinted towards the palette (in OKLCH, low chroma at the palette's hue), never pure grey ramps.
- **Signature colours, each with a job and a name** ("departure amber: something just moved"), recorded in DECISIONS. One or several: a full multi-colour system is fine when every colour's role is defined.
- **Expression lives in hue, ground and proportion, never in lower contrast.** Every pairing still meets the contrast rules in section 5.
- **Gradients and texture come from the domain's material** (the sky at dusk for a time-of-day product, paper grain for a ledger), never as filler.

**Mechanics**

- **Components use semantic tokens,** never raw values: `surface`, `surface-raised`, `text`, `text-muted`, `border`, `divider`, `accent`, `success`, `warning`, `danger`. Raw values live only in the token file.
- **Every accent has a meaning:** the primary action, the product's key states, a category. No colour is filler.
- **State colours mean the same thing everywhere.** Red is refusal or danger; it never decorates.
- **The theme is a decision, not a reflex.** One theme chosen for the product (a night-time trading desk, a paper ledger) is often stronger than following the system setting; two themes are right when people use the product in both conditions. If there are two, the dark theme is a second set of the same tokens, designed and measured for contrast in its own right, never an automatic inversion. Record the choice in DECISIONS.
- **Build palettes in OKLCH,** so steps look even to the eye, and re-measure contrast whenever a token changes.

### 9. Spacing and layout rhythm

*Why: arbitrary spacing is the fastest way to make screens look designed separately.*

- **One spacing scale** in 4 px steps (0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8 rem), never arbitrary values.
- **Section spacing is fluid:** `clamp()` from the phone gap to the desktop gap.
- **More space above a heading than below it,** so it belongs to what follows.

### 10. Components and states

*Why: the happy path is a fraction of what users and judges see.*

- **Every interactive component defines its states:** default, hover, focus-visible, active, disabled, and loading where it fetches.
- **Every data view defines its states:** first visit or empty, loading (shaped like the content), error with a way out, stale data labelled with when it was read, long content, and a large number.
- **Interface feedback is immediate:** a pressed state or a local update within about 100 ms. Settlement waits for confirmation (section 2).
- **Things that look alike act alike,** on every screen.

### 11. Motion

*Why: motion that explains cause and effect helps; motion for its own sake slows everyone down.*

- **Two kinds of motion, with different rules.** Feedback motion (a press, a toggle, a toast) is short, about 150–250 ms, and interruptible, and gestures follow springs. Expressive motion carries the product's story: scroll-driven sequences, view transitions between states, shared elements that travel, physics, generative or data-driven animation, a scene that reacts. It can be long and bold.
- **Motion has a reason,** cause and effect or the product's story, never motion added because a library made it easy.
- **Watch for motion habits.** Every section fading up on scroll, every card lifting on hover, a toast for every action, a skeleton shimmer on every load, a modal for every choice: each is a generated reflex. Keep one only where it does a job on that screen; confirm in place, show progress in the element that's loading, and let most things simply appear. Emil's `remove-animations` audits for this.
- **Use the platform's modern tools:** CSS scroll-driven animations and the View Transitions API before heavy libraries; GSAP, Motion or WebGL when the idea needs them. Expressive motion stays within the performance budgets in section 15.
- **Under `prefers-reduced-motion: reduce`, motion is removed or becomes a fade.**

---

## Part 3 · Engineering

### 12. Responsive layout

*Why: a page built as a scaled desktop picture is oversized everywhere in between, and gets repaired forever.*

- **Mobile-first, validated across the range.** 375 px is the primary design reference: write base styles for it and add `min-width` queries going up. 320 px is the mandatory minimum test, and 360 and 430 px are spot checks.
- **Every composition is designed per width, never scaled.** Grid, subgrid, flex, layering, overlap, absolute placement and sticky positioning are all fair, as long as each breakpoint is laid out for its space. The one thing forbidden is positioning page regions at percentages of a mockup and scaling the whole page as one picture. A mockup guides the look, never the layout.
- **Never size type or layout as a fraction of the width:** no `calc(100vw / N)` units, and no `font-size` in raw `vw`. Viewport units are fine where the viewport is the point: full-bleed sections and backgrounds, full-screen navigation and immersive scenes (`dvh` or `svh` for heights, never `100vh`), and fluid spacing inside `clamp()`.
- **Running text is capped at 45–75 characters** (`max-width: 65ch`), with at least a 1rem gutter on phones. The composition isn't capped: full-bleed, edge-to-edge and asymmetric layouts are welcome; a centred container is a default for text-heavy pages, not a rule.
- **Components respond to their container** (`@container`), so a card works in a sidebar and a main column alike.
- **Long values are decided at design time:** addresses and hashes get a short form (`0x1a2b…9f0e`) or wrap inside a bounded box.
- **The page never scrolls sideways** from 320 px up. Intentional horizontal interactions are fine inside their own scroll container: data tables, code, charts, timelines, carousels, horizontal navigation.
- **Respect `env(safe-area-inset-*)`** on edge-to-edge layouts.

### 13. Touch and input

*Why: a thumb is far less precise than a cursor.*

- **Tap targets are at least 44 × 44 px on phones and tablets.** WCAG 2.2's minimum is 24 × 24 px, or smaller with enough space around it, and the audit fails anything below that. Links inside a line of text are exempt.
- **Nothing depends on hover.** Whatever hover reveals is also reachable by tap and keyboard.
- **The primary action on a phone sits within thumb reach,** never behind a menu.

### 14. Images and media

*Why: images are the usual cause of layout shift and slow first screens.*

- **Every image reserves its space** with `width` and `height` or `aspect-ratio`.
- **Images are responsive** (`next/image`, or `srcset` with `sizes`) in modern formats (AVIF or WebP). When the subject would be lost on a phone, art direction changes the crop.
- **Below-the-fold images and heavy components load lazily.**

### 15. Performance

*Why: a beautiful page that loads slowly shows a blank screen to a judge on cellular.*

- **The first screen is server-rendered and complete,** with the signature component's last state in the HTML.
- **Hold the Core Web Vitals budgets:** LCP 2.5 s or less, CLS 0.1 or less, INP 200 ms or less, on first load and after hydration. A PageSpeed Insights mobile score of 90 is the target, not a pass mark: it moves with test conditions.
- **Ship less JavaScript:** server components by default, a client component only where there's interaction.
- **Expensive effects (blur, large shadows, WebGL, scroll-linked animation) are bounded** and tested on a mid-range phone.
- **Budget the bytes for the audience.** Where users pay for data or use low-end phones, the first screen's total transfer is a budget set in DECISIONS (a few hundred kilobytes, not megabytes): art drawn as SVG or small, sized raster, fonts subset to the scripts in use, no video before a tap. Measure it in the network panel on a throttled profile.

### 16. Internationalisation

*Why: hardcoded formats break the moment a user or judge isn't in your locale.*

- **Format numbers, currencies, dates and times with `Intl`,** never by hand, and state time zones where timing matters.
- **Layouts survive longer text:** nothing depends on a word's exact width.
- **Use logical properties** (`margin-inline`, `padding-block`), so a right-to-left layout is a setting, not a rewrite, when one is needed.
- **Speak the users' language, written by someone who speaks it.** Serve the languages the audience actually reads. Copy in a language the builder or agent doesn't speak is drafted, then checked by a native speaker before it ships, and marked unverified until then.
- **Every typeface covers every language served.** Before choosing a face, check its glyphs against real strings in each language, including diacritics, stacked marks and currency signs (Yoruba needs ẹ ọ ṣ ń ǹ ḿ and ₦), and confirm the web-font subset keeps them. Render those strings on a target phone. A face that fails is out, however good it looks.
- **Two currencies, one clear rule.** When money is held in one currency and thought about in another (dollars held, naira spent), show the held amount first and the familiar one beside it, labelled with the rate and when it was read.

### 17. Two kinds of done

*Why: a feature that works but looks unfinished, or looks finished but doesn't work, loses either way.*

A UI change is done only when both are true: **it works** (real data, every state handled, the gate green) and **it looks like it belongs in a polished product** (checked on screen at 375 and 1440 px, consistent with the rest, nothing placeholder). Neither counts on its own.

### 18. Check as you build, not at the end

*Why: everything above is cheap while building and expensive to retrofit.*

Every UI change is checked at 375 px and 1440 px before it's committed: screenshot both and look at them. Before a milestone, check 320, 375, 768, 1024, 1440 and 1920 px.

```bash
playwright-cli -s=check open http://localhost:3000
playwright-cli -s=check resize 375 812 && playwright-cli -s=check screenshot --filename=phone.png
playwright-cli -s=check resize 1440 900 && playwright-cli -s=check screenshot --filename=desktop.png
playwright-cli -s=check close
```

Then run the hackathon skill's `ui-audit.mjs` on the deployed URL. It enforces sections 5, 7, 12, 13 and 15 at 320, 375, 768 and 1440 px.
