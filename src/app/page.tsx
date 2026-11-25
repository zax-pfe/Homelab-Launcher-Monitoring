import Shell from "@/components/Shell/Shell";
import { getDesktopApps, getStartMenuApps } from "@/lib/apps";

export default function Home() {
  return <Shell desktopApps={getDesktopApps()} startMenuApps={getStartMenuApps()} />;
}
