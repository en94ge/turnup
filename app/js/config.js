// TurnUp devnet settings. The Program Id comes from the deployed program.
window.TURNUP = {
  PROGRAM_ID: "8erFN5YzEY5fWwU3RuTwnUGE122bNYUHxEYwbawCP8ZT",
  CLUSTER: "devnet",
  RPC: "https://api.devnet.solana.com",
  // Circle's devnet USDC. Get free test USDC at https://faucet.circle.com
  // Supabase: Project Settings > API. The anon key is public by design. Never paste the service_role key here.
  SUPABASE_URL: "https://ptsyxmgihmkdnwoyisfp.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_kIRr7nzgO5EjR6RBBKS0wg_mU6JME2W",
  MINT: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
};
if (typeof module !== "undefined") module.exports = window.TURNUP;
