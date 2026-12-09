import {
  House,
  UserRound,
  BriefcaseBusiness,
  CarFront,
  GraduationCap,
  Coins,
} from '@lucide/vue'

/*
 * Loan categories shown in the brand showcase and on the dashboard.
 *
 * The `example` values only pre-fill the EMI calculator so customers can
 * explore. They are illustrative, not offers: actual rates and tenures
 * depend on the lending partner. Edit this list to match the products
 * FinConnect actually offers.
 */
export const loanProducts = [
  {
    key: 'home',
    name: 'Home loan',
    short: 'Home',
    description: 'Buy, build or renovate your home with long, flexible tenures.',
    icon: House,
    color: '#2F6FEB',
    soft: '#EAF1FF',
    example: { amount: 2500000, rate: 8.5, years: 20 },
  },
  {
    key: 'personal',
    name: 'Personal loan',
    short: 'Personal',
    description: 'Quick funds for life’s plans, from weddings to travel.',
    icon: UserRound,
    color: '#7A5AF8',
    soft: '#F1EDFF',
    example: { amount: 500000, rate: 11, years: 5 },
  },
  {
    key: 'business',
    name: 'Business loan',
    short: 'Business',
    description: 'Working capital and growth funding for your enterprise.',
    icon: BriefcaseBusiness,
    color: '#0E9F77',
    soft: '#E6F7F1',
    example: { amount: 1500000, rate: 12, years: 7 },
  },
  {
    key: 'car',
    name: 'Car loan',
    short: 'Car',
    description: 'Drive home a new or pre-owned car with easy EMIs.',
    icon: CarFront,
    color: '#EE6A45',
    soft: '#FFF0EB',
    example: { amount: 800000, rate: 9, years: 5 },
  },
  {
    key: 'education',
    name: 'Education loan',
    short: 'Education',
    description: 'Invest in learning in India or abroad.',
    icon: GraduationCap,
    color: '#D9A323',
    soft: '#FDF5DF',
    example: { amount: 1000000, rate: 9.5, years: 10 },
  },
  {
    key: 'gold',
    name: 'Gold loan',
    short: 'Gold',
    description: 'Unlock the value of your gold with quick disbursal.',
    icon: Coins,
    color: '#C2410C',
    soft: '#FFF1E6',
    example: { amount: 200000, rate: 9, years: 2 },
  },
]
