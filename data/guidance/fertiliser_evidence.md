# Fertiliser figures, checked against the source text

A machine read of the two source pages on 31-12-2026. It is **not** a review.
`verified_by` stays empty until a person opens the page and agrees.

## Soybean, MPKV research recommendations 2026, PDF page 2
Printed: "Soybean GRDF: FYM @ 10 t ha-1 before sowing + 50:75:45 kg N:P2O5:K2O ha-1".
The four rows in `fertiliser.csv` are these figures divided by 2.4711 (acres in a hectare).
To decide: the item sits in a list about saline sodic soils and a soybean wheat
sequence. Is it right to show it for any soybean field?

## Onion, ICAR-DOGR and MANAGE eBook, PDF page 23
Printed: "for kharif it is 75:40:40:30 kg NPKS" per hectare, and
"About 15 tonnes FYM/ha".
The five rows match. They are for kharif only. Rabi and late kharif differ
(110:40:60:30 on the same page), and the app does not know the onion season.

## To approve
Open both pages, then put your name in `verified_by` and run
`python -m app.scripts.load_guidance`.
