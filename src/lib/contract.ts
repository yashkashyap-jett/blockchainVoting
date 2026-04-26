import { ethers } from "ethers";
import VotingABI from "../../artifacts/contracts/Voting.sol/Voting.json";
import contractAddress from "../../contract-address.json";

export const getContract = async (providerOrSigner: ethers.Provider | ethers.Signer) => {
    return new ethers.Contract(contractAddress.address, VotingABI.abi, providerOrSigner);
};

export const getProvider = () => {
    if (typeof window !== "undefined" && typeof (window as any).ethereum !== "undefined") {
        return new ethers.BrowserProvider((window as any).ethereum);
    }
    return null;
};
