import type { AuthMode } from '@features/authentication';
import AccountWorkspace from '../account-workspace';

const Home = ({
  mode,
  account = false,
  invite,
}: { mode?: AuthMode; account?: boolean; invite?: string } = {}) => (
  <main
    className="mx-auto min-h-[70dvh] max-w-(--content-max-width) px-4 py-8 md:px-8 md:py-12"
    id="main-content"
    tabIndex={-1}
  >
    <AccountWorkspace mode={mode} account={account} invite={invite} />
  </main>
);

export default Home;
