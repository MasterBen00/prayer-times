# Prayer Companion

Choose one of 64 Bangladesh districts, or enter latitude and longitude in the Bangladesh area. The daily table follows the selected date and the Sehri and Iftar countdowns follow the current Bangladesh date. The compass shows a clockwise bearing from true north. The calculated Hijri month shows civil dates and opens the prayer table for any selected day.

Your location and calculation settings stay in this browser. The app caches its files after the first online visit. To test this locally, build the app, open the production preview while online, wait for the service worker to control the page, and reload with the browser offline.

Open **Export to calendar** to save the selected Hijri month as an .ics file. Choose the times to include and an optional alarm. Events start at the times shown in the app, use the current settings and offsets, and have no end time. An imported calendar does not change when settings change later. Calendar apps may handle a second import of the same month differently.

## Calculations

All displayed times use 24-hour time in **Asia/Dhaka** regardless of the device's time zone. Adhan calculates the solar events from the selected point and rounds them to the nearest minute. Its defaults for these presets include a one-minute Dhuhr adjustment. [Adhan JavaScript calculation guide](https://github.com/batoulapps/adhan-js/blob/main/METHODS.md)

| Preset | Fajr angle below horizon | Isha angle below horizon |
| --- | ---: | ---: |
| Karachi (default) | 18° | 18° |
| Muslim World League | 18° | 17° |
| Egyptian General Authority of Survey | 19.5° | 17.5° |

Default Asr uses the Hanafi shadow factor of 2. The standard option uses a factor of 1, producing an earlier Asr time. The factor multiplies the object's height and the calculation adds the noon shadow in both cases. Qibla is a geographic bearing from Adhan. The compass graphic points relative to north and can be read without device motion access.

Calculation settings apply signed minute offsets to Fajr and Maghrib. The Sehri cutoff is calculated Fajr after its adjustment, minus three minutes by default. Iftar is calculated Maghrib after its adjustment, with a default extra offset of zero. The two fasting offsets can be edited separately. Compare the results with a published local calendar before using a computed cutoff.

Hijri dates use the browser's tabular Islamic civil calendar ('islamic-civil') and the selected Bangladesh civil day. The default shift is −1 day, which matches the Bangladesh moon-sighting dates in the spot checks below. A shift from −2 to +2 days changes the displayed Hijri day and its Gregorian mapping without changing prayer times. The Hijri date displayed for each civil day uses that day's calendar label throughout the day. It has no sunset rollover. Moon sighting can differ from the calculated dates.

District names and points were taken from a pinned Bangladesh GeoCode snapshot under the MIT license. Each of the 64 points was tested against the simplified OCHA/BBS district polygons distributed by geoBoundaries. Every point fell within the matching district after accounting for spelling variants. These are representative district points. [Bangladesh GeoCode source snapshot](https://github.com/nuhil/bangladesh-geocode/blob/c4b950b5cd2a65d42d75b12f7fad459e12777df6/districts/districts.json) · [geoBoundaries BGD ADM2 metadata and polygons](https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM2/)

## Bangladesh timetable spot checks

All rows use default settings. Δ is the app minus the published time in minutes. The BMD station locations can differ from the app's district points. The Islamic Foundation document also describes using district edges and different rounding for Sehri, Fajr, and Iftar. The differences in these samples do not establish a uniform correction across locations or dates.

| District and date | Reference | Sehri (app / published, Δ) | Fajr (app / published, Δ) | Iftar (app / published, Δ) |
| --- | --- | --- | --- | --- |
| Dhaka, 2 Mar 2025 | BMD station, p. 1 | 05:01 / 05:01, 0 | 05:04 / — | 18:02 / 18:05, −3 |
| Rajshahi, 2 Mar 2025 | BMD station, p. 49 | 05:09 / 05:07, +2 | 05:12 / — | 18:09 / 18:11, −2 |
| Dhaka, 19 Feb 2026 | Islamic Foundation, p. 1 | 05:10 / 05:12, −2 | 05:13 / 05:15, −2 | 17:56 / 17:58, −2 |
| Narayanganj, 19 Feb 2026 | Islamic Foundation, p. 2 | 05:09 / 05:11, −2 | 05:12 / 05:13, −1 | 17:56 / 17:56, 0 |

The civil calendar labels 2 March 2025 as 2 Ramadan 1446 and 19 February 2026 as 2 Ramadan 1447. Both reference tables list those dates as the first of Ramadan in their schedules. The default adjustment of −1 reproduces those sample labels. [Bangladesh Meteorological Department 2025 timetable](https://www.bmd.gov.bd/file/2025/01/16/pdf/179131.pdf) · [Islamic Foundation 2026 district timetable, hosted by Channel i](https://www.channelionline.com/wp-content/uploads/2026/02/dhaka.pdf)

## Install and embed

Use **Install app** or **Add to Home Screen** in a supporting browser. Browsers that support manifest shortcuts may offer **Compact prayer times** from the installed app icon. The web shortcut is also available at '/?view=compact'. Its availability in the home screen menu depends on the device and browser.

Open **Install or embed** to get iframe markup for the current district. The widget shares the app's origin and can pin a bundled district ID. Without a district ID it follows the browser's saved location. The deployed app sends framing headers that allow same-origin pages to embed the widget.

## Develop and deploy

Run these commands inside 'prayer-times' with Node 22.12 or newer.

~~~sh
npm ci
npm run dev
npm test
npm run build
npm run preview
~~~

For a production-style local test of headers and static routing, build then run 'npx wrangler dev'. When ready to publish, authenticate to Cloudflare with 'npx wrangler login' and run 'npm run deploy'. The Wrangler configuration uploads 'dist' as the 'prayer-times-bd' Workers Static Assets project. Use a distinct name if your Cloudflare account already uses it. [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)

## Licence

The code is open source under the [MIT licence](LICENSE). The district data keeps its own MIT licence.
