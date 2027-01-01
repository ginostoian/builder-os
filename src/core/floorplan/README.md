# Floor plans

Everything here is plain data and maths: no React, no browser, no database. The editor (`src/components/floorplan`),
the thumbnails, the print page and the server all use it.

| File | What it does |
|---|---|
| `plan.ts` | The saved document (`PlanDoc`), its validation, and `migratePlan` for older versions |
| `geometry.ts` | Points, lines, snapping maths, and reading lengths people type |
| `walls.ts` | Wall joins, inside lengths, moving corners without breaking the plan |
| `rooms.ts` | Finds enclosed rooms and measures them |
| `quantities.ts` | Turns rooms into quote lines (add a measurement to `MEASURES`) |
| `edit.ts` | Every change to a plan, as functions from one document to the next |
| `catalogue.ts` | Doors, windows and items: sizes and symbols |
| `shapes.ts` | The small set of shapes everything is drawn with |
| `scene.ts` | Turns a plan into shapes, one layer at a time |
| `templates.ts` | The ready-made plans |

## Adding things

- **An item, door or window:** add an entry to `catalogue.ts`. The palette, canvas, thumbnails and print pick it up.
  Never rename or remove an `id`: saved plans refer to it. Unknown ids draw as a labelled box.
- **A layer** (electrics, plumbing): add it to `LAYERS` in `scene.ts`.
- **A drawing tool:** add a file in `src/components/floorplan/tools` and list it in `tools/index.ts`.
- **A new field on the document:** make it optional with a default in `plan.ts`. If old plans need converting, raise
  `PLAN_VERSION` and add a step to `migratePlan`.
- **Quantities for quotes:** `rooms.ts` already gives floor area, perimeter and wall area for each room.

All lengths are whole millimetres. Angles are degrees, clockwise, because y points down the page.

The fitted kitchen (`plan.kitchen`) has its own folder, `src/core/kitchen`, and its own planner. Here it's only drawn.
