import { mountApp } from '@x10/shared/runtime';
import {
  Axe,
  BookOpen,
  Disc,
  Flame,
  Info,
  Trees,
  Warehouse,
} from 'lucide-react';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS = [
  <Trees key="pile" />,
  <Warehouse key="woodshed" />,
  <Axe key="maul" />,
  <Disc key="rings" />,
  <Flame key="kindling" />,
  <BookOpen key="almanac" />,
  <Info key="about" />,
];

mountApp(
  {
    ...config,
    nav: config.nav.map((item, idx) => ({ ...item, icon: ICONS[idx] })),
  },
  <App />,
);
