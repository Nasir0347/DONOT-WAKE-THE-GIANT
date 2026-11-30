# Bug fix report

| Confirmed defect                         | Root cause and repair                                                                                                                                                            |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Desktop menu horizontal scrollbar        | Large viewport-based text and rotation exceeded the hero box. The wordmark now sizes against its own container with space for the transform.                                     |
| Cropped mobile Skin Shop preview         | An already tight shop camera was cropped again to 58% of the source. The shop camera now frames Glim against source aspect and the preview keeps nearly the entire fitted frame. |
| Settings Back and Home clipped on mobile | Navigation and controls shared a scrolling panel. The title and navigation sit outside the scrollable settings list.                                                             |
| Cut-off world tabs                       | One horizontally scrolling row extended beyond mobile view. Tabs form a two-row grid when viewport space is limited.                                                             |
| Missing desktop shortcuts                | The first chamber shows the main actions. H and the Controls button open the reference with the same input definitions used by gameplay.                                         |
| Oversized default mobile joystick        | The fluid default is now constrained to 96–158 CSS pixels before the preference multiplier.                                                                                      |
| iOS audio interruption recovery          | A touch completion can resume the AudioContext in a user gesture after an interruption.                                                                                          |
| Cramped or visually diffuse playfield    | Glim's render size increased independently of collision. The camera uses more desktop space and peripheral rocks are fewer and farther away.                                     |

The supplied 14 screens and two video timelines were reviewed. No separate `design-references/` directory was found under the game project. The purple-and-gold reference available in the conversation informed the visual treatment.
