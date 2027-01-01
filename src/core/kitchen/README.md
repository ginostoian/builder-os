# Kitchens

A fitted kitchen inside a floor plan (`plan.kitchen`). Plain data and maths, like `src/core/floorplan`, whose walls, doors
and windows it uses. The planner (`src/components/kitchen`), the client's page, the PDF pack and the quote all read it.

| File | What it does |
|---|---|
| `model.ts` | The saved document and its validation. **Never put a price in it: it goes to clients** |
| `catalogue.ts` | Units, appliances, sinks, hobs and taps, in UK sizes |
| `finishes.ts` | Door styles, colours, handles, worktops, floors, and ready-made looks |
| `fronts.ts` | How each front splits into doors, drawers and appliances |
| `space.ts` | Footprints, heights, wall faces and the free space along them |
| `place.ts` | Adding, moving, resizing and copying units |
| `tops.ts` | Worktops, plinths, end panels and splashbacks, worked out from the units |
| `parts.ts` | The list of everything, prices, and quote lines |
| `checks.ts` | Overlaps, blocked doors and rules of thumb |
| `layouts.ts` | Draws a first kitchen for a room |
| `elevation.ts` | Front views of each wall |
| `symbols.ts` | Units seen from above, on the floor plan |

To add a unit, add it to `catalogue.ts`; if it looks like nothing else in 3D, give it a model in
`src/components/kitchen/three/`. Never rename or remove an `id`. Prices are kept in `floor_plan_kitchens` and
`kitchen_ranges`, by the `key` of each row in `parts.ts`.

## Things that won't fit

`checks.ts` finds them and `fixes.ts` puts them right. `serious` means it can't be built as drawn: it's shown in red, and
has to be ticked off before the kitchen is shared or quoted. Positions are whole millimetres, so 2 mm is rounding and 3 mm
is a real overlap. A fix is only offered if trying it leaves fewer problems. `checks.test.ts` tries the ready-made layouts
in random rooms, so a new check that raises false alarms fails there.
