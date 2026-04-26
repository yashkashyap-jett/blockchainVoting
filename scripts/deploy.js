const hre = require("hardhat");
const fs = require("fs");

async function main() {
  const Voting = await hre.ethers.getContractFactory("Voting");
  
  const now = Math.floor(Date.now() / 1000);
  const startTime = now + 60; // starts in 60 seconds
  const endTime = now + 600;  // ends in 10 minutes from now

  const voting = await Voting.deploy(startTime, endTime);
  await voting.waitForDeployment();

  const address = await voting.getAddress();
  console.log("Voting contract deployed to:", address);
  console.log("Start Time:", startTime);
  console.log("End Time:", endTime);

  // Write the contract address to the frontend
  fs.writeFileSync(
    "./src/lib/contract-address.json",
    JSON.stringify({ address }, undefined, 2)
  );

  // Read ABI from Hardhat artifacts
  const artifact = require("../artifacts/contracts/Voting.sol/Voting.json");
  fs.writeFileSync(
    "./src/lib/Voting.json",
    JSON.stringify(artifact, undefined, 2)
  );
  
  console.log("Contract address and ABI exported to frontend.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
