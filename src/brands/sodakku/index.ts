import type {Brand} from '../types';

const PRIMARY = '#F3E008';

const brand: Brand = {
  key: 'sodakku',
  colors: {
    primary: PRIMARY,
    primaryPressed: '#C2B306',
    /** Navy outline of the Sodakku HSD logo; yellow text on white is unreadable (1.3:1). */
    primaryText: '#172E4D',
    /** White on the yellow primary is unreadable; the app's ink colour is used instead. */
    onPrimary: '#1A1A1A',
  },
  assets: {
    logo: require('../../assets/images/sodakku-hsd-logo.png'),
    splash: require('../../assets/images/sodakku-hsd-logo.png'),
    /** Background yellow of the logo artwork, so the square image blends edge to edge. */
    splashBackground: '#F8CA1D',
    splashMinMs: 1500,
  },
};

export default brand;
