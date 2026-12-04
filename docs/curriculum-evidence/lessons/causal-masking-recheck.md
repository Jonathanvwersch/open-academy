# Causal masking worked example

Independent recheck of cm-mask-scores.worked. Zip the four-token sequence (the, cat, sat, on) with itself shifted by one position. The resulting three ordered pairs are (the,cat), (cat,sat), (sat,on), exactly the table rows read vertically. Only the first member of each pair indexes the 3×3 input mask, so “on” has no column. Repeating the construction with (the,cat,sat) and no EOS gives two pairs. The corrected paragraph distinguishes these two data sequences. This result concerns target availability, separately from the causal mask.
