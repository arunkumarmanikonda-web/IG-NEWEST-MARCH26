import {accountContext} from "../../../../lib/supabase/server";
import {errorJson,HttpError,privateJson,readJson} from "../../../../lib/http.mjs";

export async function POST(request) {
  try {
    const {operation,test_id=null}=await readJson(request,512);
    if (!["stop","pause","resume"].includes(operation) ||
        (operation==="stop" ? typeof test_id!=="string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(test_id) : test_id!==null))
      throw new HttpError("Choose an available search action.");
    const {client,staffVerified,policiesAccepted}=await accountContext();
    if (!staffVerified || !policiesAccepted) throw new HttpError("Staff verification required.",403);
    const {error}=await client.rpc("ig_organic_control",{operation,test_id});
    if (error?.code==="42501") throw new HttpError("Settings access required.",403);
    if (error) throw new HttpError("Could not apply this change. Refresh to check the current status.",409);
    return privateJson({ok:true});
  } catch (error) { return errorJson(error); }
}
