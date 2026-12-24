import { ArrowLeftRight, Building2, Hammer, House, MapPin } from '@lucide/vue'

const VISUALS = {
  'Home Loan': { icon: House, color: '#2F6FEB', soft: '#EAF1FF' },
  'Loan Against Property': { icon: Building2, color: '#7A5AF8', soft: '#F1EDFF' },
  'Balance Transfer': { icon: ArrowLeftRight, color: '#0E9F77', soft: '#E6F7F1' },
  Plot: { icon: MapPin, color: '#EE6A45', soft: '#FFF0EB' },
  'Plot + Construction': { icon: Hammer, color: '#B7860F', soft: '#FDF5DF' },
}

export function getLoanTypeVisual(loanType) {
  return VISUALS[loanType] ?? VISUALS['Home Loan']
}
