import { notFound } from 'next/navigation';
import { DesignSystemPage } from '@pages/design-system';

const Page = () => {
  if (process.env.NODE_ENV !== 'development') notFound();

  return <DesignSystemPage />;
};

export default Page;
