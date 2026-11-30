# Campaign validation

The campaign contains 100 story chambers across ten worlds. The level test suite validates object placement, reachability and route topology, then simulates quiet completion of each chamber and traverses both fork paths of every level. Shortcut crystal counts and the absence of shortcut bonuses on the quiet route are asserted. The procedural validator checks 360 seeded challenge layouts.

Focused tests cover guardian directional vision and cover, echo sources, ice inertia, settings migration, stage-specific retry hints, save handling and SDK callback recovery. Browser results cover representative real input and the live portal. They do not represent 100 separate manual runs.
