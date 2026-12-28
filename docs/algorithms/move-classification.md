# Move classification · design for Phase 3

Normalize before and after scores to the mover's perspective. For comparable centipawn scores, loss is max(0, before − after). Preserve mate direction and distance separately. Document search limits, confidence, win probability mapping and classification boundaries with known-position regression tests. Verify tactical labels and alternative moves before display. No thresholds have been calibrated.
