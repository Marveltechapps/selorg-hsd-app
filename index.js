/**
 * @format
 */

import 'react-native-gesture-handler';
import {AppRegistry} from 'react-native';
import App from './App';
import {brand} from './src/brand';

// Selorg: 'SelorgHSDScanner' (app.json name, unchanged). Native code starts the
// component of its own brand, so a bundle of the other brand cannot start.
AppRegistry.registerComponent(brand.rnComponentName, () => App);
