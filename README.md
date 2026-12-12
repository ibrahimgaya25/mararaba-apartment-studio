# Mararaba Apartment

An editable, metre-scale architectural concept using Three.js. The self-contained viewer opens in a WebGL-capable browser and works offline. See **Design notes** in the viewer for the room photographs, bathroom concept and plan comparison.

## Realistic finishes and lighting

**Apartment renders** contains 22 photographic-style concept images covering all eleven spaces, including the balcony. Use **Wide view** for the layout and **Detail view** for a closer framing. Wide images use doorway or cutaway camera positions where needed in small spaces. Each still uses the model as a layout reference. **Walk this space** opens the corresponding editable space. The stills illustrate default finishes and stay fixed when the model is edited.

**360° tour** opens a photographic panorama in any of the eleven spaces. Drag or use the arrow keys to look around. Use the labeled doorways to move between rooms connected on A03. Each room has one camera position. The panoramas are generated interpretations of the proposed finishes, including surfaces beyond the original pictures. **Walk freely in 3D** switches to the editable model in the current room.

The free walkthrough samples each room’s panoramic concept image for warm indirect lighting and material reflections as you move. A low angled sun casts window shadows. Upholstered cushions have curved profiles and fabric sheen. These effects run in the moving view.

The wall finish uses shallow plaster relief at a consistent scale. The floor materials vary between boards and tiles, with contact shading around walls and furniture. The sofa has piped seat cushions and both beds have draped linen.

The 3D surfaces have grain and relief maps for oak, limestone, linen and wool. The furnished model includes the slatted TV backing, a draped throw, illuminated vanity details and eleven proposed recessed lights. The GLB includes the material maps and the light positions. The neighbourhood through the windows is an illustrative backdrop, and the fixture design and light levels are conceptual.

Switch on **Realistic lighting** to progressively trace reflected and bounced light in the current view. Moving the camera or changing the model starts a fresh render. Rendering speed depends on the graphics hardware. The normal walkthrough remains available through the same switch.

## Review and edit

- **Cutaway** and **Plan** set the camera and wall section. The ceiling can be toggled for interior review. Drag to orbit (pan in plan), right-drag to pan, and scroll or pinch to zoom. **Fit view** frames the whole unit.
- Select a space in the inspector or click its floor or furniture. **Walk** places you in that room. On a phone, Walk fills the available screen. Tap **Exit full screen** for the model controls and **Full screen** to expand again. Drag the lower-left joystick to walk and swipe the scene with your other thumb to look around. Push the joystick farther to walk faster, then lift your thumb to stop. On a computer, drag to look and use WASD or the arrow keys to walk. Esc returns to orbit. The walk camera respects partitions and balcony limits. Furniture and door movement clearances require separate review.
- Choose one of four finishes independently for each floor. In furnished rooms, expand **Furniture placement**, select an item and move it in 0.10 m steps or rotate it by 15°. Movements use the sheet axes. The model allows design experiments, including overlaps.
- Use **Export model** to save a full-height GLB with the current finishes and furniture positions. A separate JSON saves viewer settings and camera position for reimport. Changes are also kept in the browser when local storage is available.
- In Blender, choose **File > Import > glTF 2.0** and open the GLB. The building is grouped into base, floor, walls, furniture and ceiling, with named component meshes. Hide the ceiling group for interior editing. The export uses metres, Y-up in glTF. Blender's importer handles axis conversion. The scene represents one accommodation level.

## Drawing basis and assumptions

Source: *Remodel_Prosed Layout_Lt_Ibrahim.pdf*, Ifeoma Nwanze, December 2026. A03 is the design authority. A01 shows the existing dwelling, tub and balcony front. A02 identifies the revised sanitary partitions, WC and glass-block wall. A03 adds shower upstands, extractor fans, a 1.50 m services wall and a pocket sliding door. The upper shower room opens to the second bedroom and the left shower room to the principal bedroom. The visitor WC opens to the entry lobby.

| Space | Printed A03 area |
| --- | --- |
| Principal bedroom | 18 m² |
| Second bedroom | 15 m² |
| Living room | 21 m² |
| Kitchen | 10 m² |
| Store | 3 m² |
| Principal shower room, left | 2 m² |
| Second shower room, upper | 3 m² |
| Entry lobby | 2 m² |
| Bedroom lobby | 2 m² |
| Visitor WC and balcony | Unscheduled |

The sheet does not give setting-out dimensions. The model follows the drawn proportions and uses the larger bedroom's area as an approximate scale. Room labels retain the architect's rounded areas. For example, the left bathroom's outer clear-face rectangle is about 2.73 × 1.59 m before linings and the service chase, while its sheet label reads 2 m². These figures need reconciliation by survey. Neither the image trace nor the mesh areas are construction measurements. The visitor WC includes a compact wall-hung handwash basin opposite the pan. Its proposed bowl is 360 mm wide, projects about 231 mm from the wall, and has a rim about 850 mm above the floor. Confirm the fixture, fixings, water supply, waste route and clearances on site. The narrow WC opening, approach, pan clearance and pocket travel need verification. The glass-block panel is interpreted as a transom above the pocket partition. Both showers have low upstands, open entries and fixed glazing; an accessible flush threshold was not specified.

The principal bedroom has one freestanding wardrobe toward the balcony end of the room. On the other side of the window, an oak dressing table has an oval brass-framed mirror and an upholstered stool. The living room has an L-shaped sectional facing the TV on the partition shared with the second bedroom. Its chaise runs along the exterior-wall side. A 3.36 × 2.44 m woven area rug anchors the sectional and low tables.

Photos inform the window grilles, front door and twin living-room windows, kitchen cabinetry and wet-room context. One recovered generated bathroom study informs the stone palette, timber vanities and dark fittings. The earlier bathtub is replaced with showers. Other colours, furniture, lighting treatment, exact window details and joinery are design proposals.

The enclosing walls are approximately 225 mm thick; wet-room partitions vary. Assumed wall height is 2.90 m, door head 2.10 m, standard window sill 0.90 m and wet-room sill 1.60 m. All opening sizes, wall thicknesses and heights other than the A03 1.50 m service wall are provisional. The site orientation is unknown. The viewer's compass denotes the top of the plan sheet.

The owner describes a “6 block apartment building” with two-bedroom flats. The modeled extent is the A03 two-bedroom flat and its balcony. The arrangement of flats across blocks and floors is unconfirmed. The building elevations, floor level, roof, neighbouring units, common stairs and site grade need further references. The ceiling shows the upper interior boundary. Balcony details and the view beyond the windows are illustrative.

**Concept review only.** Obtain measured plans and coordinated architectural, structural and services information before construction. Verify structural support, stair and balcony access, guard design, WC clearances, ventilation, waterproofing, drainage and service routes.

## Source and rebuild

Run `npm install` with Node.js and then `npm run build`. Open `docs/index.html`. No server is needed at runtime. `model.js` defines room floor polygons, schedules, floor textures and material palettes. `shell.js` builds the partitions, openings, ceiling and bathroom fixtures. `furniture.js` defines moveable furnishings. `app.js` handles interaction, room selection, settings and GLB export. The plan-space conversion is X = (pixel x − 47)/115, Z = (pixel y − 38)/115 in metres relative to the origin of the working A03 extract supplied as A03-trace.png. Sheet-up corresponds to negative Z.

The build includes Three.js r180, three-gpu-pathtracer and three-mesh-bvh. License notices are included in Three-LICENSE.txt and Renderer-licenses.txt. The source archive is editable; the standalone viewer already includes the runtime. The drawings and room reference images remain attributable to their original creators.
