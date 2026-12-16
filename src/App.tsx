import { useEffect } from 'react';
import Layout from './components/Layout';
import { useLang } from './i18n';
import { navigate, useRoute } from './lib/router';
import { loadSession, useSession } from './lib/session';
import Codes from './pages/Codes';
import Entry from './pages/Entry';
import Movements from './pages/Movements';
import Overview from './pages/Overview';
import ProductDetail from './pages/ProductDetail';
import ProductForm from './pages/ProductForm';
import Products from './pages/Products';
import Scan from './pages/Scan';

export default function App() {
  useLang(); // re-render everything when the language changes
  const route = useRoute();
  const s = useSession();
  useEffect(() => { void loadSession(); }, []);

  // every page except the entry page and the barcode sheet needs a role
  const needsRole = route.name !== 'entry' && route.name !== 'codes';
  useEffect(() => { if (s.loaded && !s.role && needsRole) navigate('/'); }, [s.loaded, s.role, needsRole]);

  let page;
  switch (route.name) {
    case 'scan': page = <Scan ean={route.ean} key={route.ean ?? ''} />; break;
    case 'products': page = <Products />; break;
    case 'product': page = <ProductDetail id={route.id} key={route.id} />; break;
    case 'product-new': page = <ProductForm id={null} ean={route.ean} key={`n${route.ean}`} />; break;
    case 'product-edit': page = <ProductForm id={route.id} ean={null} key={`e${route.id}`} />; break;
    case 'movements': page = <Movements />; break;
    case 'overview': page = <Overview />; break;
    case 'codes': page = <Codes />; break;
    default: page = <Entry />;
  }
  if (needsRole && !s.role) page = null;
  return <Layout route={route}>{s.loaded ? page : null}</Layout>;
}
