import type { AuthMode } from '@features/authentication';
import AccountWorkspace from '../account-workspace';

const Home = ({ mode, account = false }: { mode?: AuthMode; account?: boolean } = {}) => (
  <main
    className="mx-auto min-h-[70dvh] max-w-(--content-max-width) px-4 py-8 md:px-8 md:py-12"
    id="main-content"
    tabIndex={-1}
  >
    <AccountWorkspace mode={mode} account={account} />
  </main>
);

export default Home;
