import Redirect from "@/components/Redirect";
import { getConfig } from "@/lib/data";

export default function Home() {
  const links = Object.entries(getConfig().editions).map(([id, e]) => ({ id, name: e.name }));
  return <Redirect links={links} />;
}
