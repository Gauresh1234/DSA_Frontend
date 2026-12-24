/*
 * Lenders named on the landing page. Taken from the larger lenders in the
 * backend's scripts/add_lenders.py.
 *
 * `logo` is a file in src/assets/lenders, saved at twice the width and height
 * given here so it stays sharp. The sizes differ to make the logos look
 * equally large. A lender without a logo is shown by name.
 *
 * The logos are the lenders' trademarks. Get each lender's permission before
 * going live, or remove its `logo`.
 */
export const LENDER_GROUPS = [
  {
    label: 'Banks',
    lenders: [
      { name: 'State Bank of India', logo: 'sbi', width: 117, height: 40 },
      { name: 'HDFC Bank', logo: 'hdfc', width: 148, height: 25 },
      { name: 'ICICI Bank', logo: 'icici', width: 148, height: 29 },
      { name: 'Axis Bank', logo: 'axis', width: 136, height: 34 },
      { name: 'Bank of Baroda', logo: 'bob', width: 120, height: 39 },
      { name: 'Punjab National Bank', logo: 'pnb', width: 109, height: 43 },
      { name: 'Canara Bank', logo: 'canara', width: 147, height: 32 },
      { name: 'Union Bank of India', logo: 'union', width: 148, height: 31 },
      { name: 'Kotak Mahindra Bank', logo: 'kotak', width: 137, height: 34 },
      { name: 'IDFC FIRST Bank', logo: 'idfc', width: 115, height: 41 },
    ],
  },
  {
    label: 'Finance companies',
    lenders: [
      { name: 'LIC Housing Finance', logo: 'lichfl', width: 108, height: 44 },
      { name: 'Bajaj Housing Finance', logo: 'bajajhfl', width: 106, height: 44 },
      { name: 'Aditya Birla Housing Finance', logo: 'abhfl', width: 110, height: 43 },
      { name: 'Godrej Housing Finance', logo: 'godrej', width: 132, height: 36 },
      { name: 'Tata Capital', logo: 'tata', width: 148, height: 29 },
      { name: 'Can Fin Homes', logo: 'canfin', width: 85, height: 50 },
      { name: 'PNB Housing Finance' },
    ],
  },
]
