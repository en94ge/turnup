// TurnUp devnet settings. The Program Id comes from the deployed program.
window.TURNUP = {
  PROGRAM_ID: "8erFN5YzEY5fWwU3RuTwnUGE122bNYUHxEYwbawCP8ZT",
  CLUSTER: "devnet",
  RPC: "https://api.devnet.solana.com",
  // Circle's devnet USDC. Get free test USDC at https://faucet.circle.com
  MINT: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
};
if (typeof module !== "undefined") module.exports = window.TURNUP;
