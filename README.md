# grishmagajurel.com

My portfolio website: my work, experience and a way to get in touch.

## Built with

- HTML, CSS and JavaScript modules, with no framework
- WebGL scenes with [three.js](https://threejs.org), kept in `site/js/vendor`
- Inter Tight, from the Inter project
- People from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatar library, in `site/people`
- The weather in Washington DC from [Open-Meteo](https://open-meteo.com) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), or from the [National Weather Service](https://www.weather.gov) if that does not answer

## Where things are

- `site/data`: the words, projects and numbers
- `site/js/scenes`: one 3D scene for each page, and one for the page of a project
- `site/js/flight.js`: how the ball takes you from page to page, with `gl/brush.js` for the ink
- `site/js/count.js`: how many people visit, and which pages they open, with [GoatCounter](https://www.goatcounter.com) and without cookies
- `site/js/sky.js`: the time of day, the season and the weather on Projects. Add `?at=2026-04-02T19:10&sky=rain` to the address to see another one; `sky` can be clear, cloudy, fog, rain, storm or snow
- `site/js/objects`: the five objects on the pages of the projects, each built from its project's numbers
- `site/js/gl`: letters, glass, light, the marble that bounces, the neighbourhood on Projects with its rooms and people, and the cat tree on Contact with its ten kinds of cats

There is no build step. Serve `site/` with any static server to run it.

## License

The code is under the MIT License. The photos, project reports, writing and personal details are not:
they are © Grishma Gajurel, all rights reserved. See [LICENSE](LICENSE).
