soi(){ out=$(curl -sL -m 20 -A 'Mozilla/5.0' "$1" | sed -E 's/<[^>]+>/ /g' | tr -s ' \n\t' ' ' | grep -oiE ".{0,140}($2).{0,160}" | head -${3:-2}); printf '### %s\n%s\n' "$1" "$out"; }
soi https://en.wikipedia.org/wiki/Mashpee_Tribe_v._New_Seabury_Corp. 'jury|1685|dismiss' 5 &
soi https://en.wikipedia.org/wiki/Mashpee_Wampanoag_Tribe '1665|1685|2007|consent' 6 &
soi https://www.nhpr.org/2024-05-01/the-witness-stones-project-unearths-and-shares-stories-of-northern-slavery 'student|stones' 3 &
soi https://www.nps.gov/nebe/learn/historyculture/indigenous-history.htm 'whal' 3 &
soi https://en.wikipedia.org/wiki/Crispus_Attucks '1750|whal' 3 &
soi https://en.wikipedia.org/wiki/Wampanoag 'eastern Rhode Island|southeastern' 2 &
soi https://webarchive.library.unt.edu/eot2008/20090508031027/http://earthquake.usgs.gov/regional/states/events/1755_11_18.php 'chimney' 2 &
soi https://www.cbsnews.com/boston/news/boston-space-saver-snow-rules '48 hours' 2 &
soi https://mashpeewampanoagtribe-nsn.gov/2025-september-mittark-our-circle 'clambake' 3 &
soi https://www.mashpeema.gov/node/6591 'herring' 2 &
soi https://mysticriver.org/herring-monitoring 'Wampanoag|native' 2 &
soi https://en.wikipedia.org/wiki/Blessing_of_the_Fleet 'Gloucester|Portuguese|New Bedford|Provincetown' 3 &
soi https://boston1775.blogspot.com/2012/05/ropewalks-in-west-end.html 'ropewalk' 2 &
soi https://currentresults.com/Weather/Massachusetts/Places/boston-weather-averages.php 'snow' 3 &
soi "https://en.wikipedia.org/wiki/Patriots%27_Day" 'Marathon|April' 3 &
soi https://en.wikipedia.org/wiki/Family_reunification_ads_after_emancipation 'unsuccessful|newspaper' 2 &
soi https://en.wikipedia.org/wiki/History_of_slavery_in_Massachusetts '1790|percent|population' 4 &
soi https://en.wikipedia.org/wiki/Cranberry 'Massachusetts|harvest' 3 &
soi https://en.wikipedia.org/wiki/Elizabeth_Freeman '1781' 2 &
soi https://www.nps.gov/articles/000/slavery-and-law-in-early-ma.htm 'freedom suit|sued|petition' 3 &
wait
