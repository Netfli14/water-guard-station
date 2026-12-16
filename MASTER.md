# Water Guard Station design system

RiverPulse / Water Guard is an environmental monitoring platform for the team, robot operators, residents and jury guests. Its primary tasks are viewing received measurements, locating the robot, reporting pollution and operating RC-01. The homepage explains the project; the operational screens prioritise clear controls and readings.

## December 2026 colour tokens

| Token | Value | Role |
| --- | --- | --- |
| navy | #091D2C | Page background |
| surface | #102938 | Measurement and control panels |
| heading | #F1F8FA | Headings and primary figures |
| muted | #A9C3CE | Captions and units |
| tide | #55DFCD | Actions, links and fresh telemetry |
| sun | #FFDA46 | Landing title, primary action, second river on comparison charts |
| on-action | #05262C | Text on primary buttons |
| warn | #F6CA88 | Disconnected or waiting |
| danger | #FF978E | Error messages |

The deeper night theme uses #040F18 as its background. The density map keeps its own colour scale. Each status has an icon and text so it remains clear without colour.

## Typography and layout

Inter is self-hosted at `/fonts/inter-variable.woff` with Latin, Cyrillic and Kazakh glyphs. Measurements use tabular numerals. The shell uses responsive 20–64px gutters. The gallery fits its column on tablets and stacks below the introduction at 760px. Use labelled native buttons, visible focus states and 44px touch targets.

## Photographs

The nine WebP files under `public/assets/field/` use the team's December photos. The three full robot views use transparent masks. The other six are cropped details. The previous public image paths also serve the new hardware photos. Keep the uncropped room photos and image metadata out of public assets and version control. Keep the logo, favicon, presentation, poster and QR destinations intact.

## Motion

The robot enters over 640ms. The sun rises behind the robot. Four moving current traces and animated reflections continue while the gallery is visible. Only the linework responds to mouse movement. The background pause control also pauses the repeating hero animations. Switching photos uses a 380ms entrance and a 160ms exit. Allow swipe, arrow keys, on-screen controls and Escape to close the enlarged view. The four-stage story pairs each step with a hardware photo and an explanatory drawing. Narrow screens and touch devices use the step buttons without sticky scrolling.

Respect changes to reduced motion while the page is open. The backdrop can be paused independently. The robot provider stays outside route animations so transitions never delay readings or STOP commands.

## Last run

A disconnected robot with no readings shows only its disconnected status. A retained packet shows the time received in Kazakhstan and the last-run label. Confirm current readings through the active connection or the server. A restored session snapshot alone cannot establish a live connection.

The latest-reading endpoint supplies a single packet. The tab holds up to 900 packets for the current boot and caches only the most recent validated reading across reloads. A changed boot ID starts a new journal. The weekly test run from October 28 to November 3 is visible on both water pages and Analytics. Its modelled data never enters the measurement export. Each parameter opens a daily chart with an optional second river, and a separate weekly CSV retains synthetic_example for every row.

## Bluetooth discovery

Look for the custom service and the RiverPulse-RC, WaterGuard, Water Guard and RC-01 name prefixes. Reconnection is explicit. The tab remembers only the ID of the last device that passed service and characteristic discovery and subscribed to notifications. A permitted device may be offline. Keep a new search available and leave STOP acknowledgements unchanged.

## Functional constraints

Preserve all existing routes, language switching (RU/KZ/EN), theme switching, user/admin/jury roles, account/session logic, report drafts and exports, visitor counter, both rivers and their labelled example weeks. Real telemetry must remain distinct from synthetic examples; missing readings stay empty and stale readings stay flagged.

Do not change ESP32 BLE GATT, firmware, packet validation, STOP acknowledgements, WSS, authenticated HTTP ingestion, Google Maps, camera/YOLO, stored data, original PDFs or QR destinations for a visual task.

## Density map and immediate entry

The map opens on the team's Sarykol coordinate, 42.535650, 68.288398, with a waste-density mode selected. The existing Google map remains available through the ordinary-map switch, and both rivers remain selectable. The scientific blue–cyan–green–yellow–orange–red ramp is confined to the density visualisation.

Density is a deterministic simulation labelled as a model with a relative index in the legend. It has no mass units or live timestamps and never enters telemetry, reports or exports. Do not imply that its clusters were measured or that the robot was moved to Sarykol. Preserve the supplied coordinate rather than inventing river geometry.

MapLibre supplies the WebGL heatmap and OSM raster cartography. A native 2D raster map handles unavailable WebGL2, with geographic heat/marker alignment, pointer and keyboard panning, zoom and centre controls. If cartography fails, an explicit message accompanies the remaining georeferenced demo layer. Retain OSM attribution in every rendering path.

The public homepage renders immediately, before saved preferences and portal bootstrap complete; protected-route session gates stay intact. The footer uses content height with a short wordmark area instead of a fixed tall container. Its entry ring runs once and respects changes to reduced motion; idle frames sleep.

See `docs/DESIGN_REVIEW.md` and `docs/DENSITY_MAP_QA.md` for checks and limits.
