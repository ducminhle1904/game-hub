lay(){ curl -sL -m 15 -A 'Mozilla/5.0' "$1" | sed -E 's/<[^>]+>/ /g' | tr -s ' \n\t' ' ' > "t-$2.txt"; }
lay https://www.nps.gov/articles/000/slavery-and-law-in-early-ma.htm nps &
lay https://www.masshist.org/database/558 mhs &
lay https://en.wikipedia.org/wiki/Quock_Walker quock &
lay https://mashpeewampanoagtribe-nsn.gov/timeline tl &
lay https://mymodernmet.com/cape-cod-indigenous-land-return/ land &
lay https://en.wikipedia.org/wiki/Mashpee_Tribe_v._New_Seabury_Corp. seabury &
lay https://www.nhpr.org/2024-03-15/slavery-north-connecticut-new-england-students-history ws &
wait
hoi(){ echo "--- $1 / $2"; grep -oiE ".{0,260}($2).{0,320}" "t-$1.txt" | head -${3:-2}; }
wc -c t-*.txt
hoi nps 'petition the General Court' 1; hoi nps 'married, had children' 1; hoi nps 'Walker' 2; hoi mhs 'petition' 3; hoi quock '1783' 2
hoi tl '1685|1870|1976|2007' 5; hoi land 'October 30' 1; hoi seabury 'verdict was returned' 1; hoi ws 'stone' 2
