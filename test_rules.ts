import { scanRenameRulesEngine } from './services/organizerService.ts';
import { renameRules, loadRenameRules } from './rename/renameService.ts';
import { monitoredFolders } from './monitoring/monitoringService.ts';

async function run() {
  loadRenameRules();
  console.log("Rules loaded:", renameRules.length);
  const activeSimpleRules = renameRules.filter(r =>
    r.isActive && r.isSimpleRule && r.simpleFields && r.simpleFields.sourceFolder
  );
  console.log("Active Simple Rules:", activeSimpleRules.map(r => r.name));
  await scanRenameRulesEngine();
}
run();
