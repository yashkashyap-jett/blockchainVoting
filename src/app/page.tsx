"use client";

import { useState, useEffect } from "react";
import { ethers } from "ethers";
import toast from "react-hot-toast";
import { Loader2, Plus, CheckCircle2, ShieldAlert, Award, Clock, Fingerprint, Activity } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import VotingABI from "@/lib/Voting.json";
import ContractAddress from "@/lib/contract-address.json";

const CONTRACT_ADDRESS = ContractAddress.address;
const ABI = VotingABI.abi;

declare global {
  interface Window {
    ethereum: any;
  }
}

// Use hardhat test account #10 as the simulated relayer for gasless voting
const RELAYER_PRIVATE_KEY = "0xb3c1ebfa8bf133575691392661c09abce10b6ac5cb9291bfdf5bc1610d440026";

interface Candidate {
  id: number;
  name: string;
  voteCount: number;
}

export default function Home() {
  const [account, setAccount] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isWhitelisted, setIsWhitelisted] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [hasVoted, setHasVoted] = useState(false);
  const [loading, setLoading] = useState(false);

  // Timer states
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(Math.floor(Date.now() / 1000));
  
  // Form states
  const [newCandidateName, setNewCandidateName] = useState("");
  const [whitelistAddress, setWhitelistAddress] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [votingForId, setVotingForId] = useState<number | null>(null);

  useEffect(() => {
    checkIfWalletIsConnected();
    const interval = setInterval(() => setCurrentTime(Math.floor(Date.now() / 1000)), 1000);

    if (typeof window !== "undefined" && window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts: string[]) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          fetchBlockchainData(accounts[0]);
        } else {
          setAccount(null);
          setCandidates([]);
        }
      });
    }
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (account) fetchBlockchainData(account);
  }, [account]);

  const checkIfWalletIsConnected = async () => {
    if (typeof window === "undefined" || !window.ethereum) return;
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.listAccounts();
      if (accounts.length > 0) {
        setAccount(accounts[0].address);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const connectWallet = async () => {
    if (typeof window === "undefined" || !window.ethereum) {
      toast.error("Please install MetaMask!");
      return;
    }
    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      setAccount(accounts[0]);
      toast.success("Wallet connected!");
    } catch (error: any) {
      toast.error(error.message || "Failed to connect");
    } finally {
      setLoading(false);
    }
  };

  const fetchBlockchainData = async (userAddress: string) => {
    if (!window.ethereum) return;
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);

      const adminAddress = await contract.admin();
      setIsAdmin(adminAddress.toLowerCase() === userAddress.toLowerCase());

      const voted = await contract.hasVoted(userAddress);
      setHasVoted(voted);

      const whitelisted = await contract.isWhitelisted(userAddress);
      setIsWhitelisted(whitelisted);

      const sTime = await contract.startTime();
      const eTime = await contract.endTime();
      setStartTime(Number(sTime));
      setEndTime(Number(eTime));

      const allCandidates = await contract.getAllCandidates();
      setCandidates(allCandidates.map((c: any) => ({
        id: Number(c.id),
        name: c.name,
        voteCount: Number(c.voteCount),
      })));
    } catch (error) {
      console.error(error);
    }
  };

  const addCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCandidateName.trim()) return toast.error("Candidate name empty");
    try {
      setIsSubmitting(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
      const tx = await contract.addCandidate(newCandidateName);
      toast.loading("Adding candidate...", { id: "add_cand" });
      await tx.wait();
      toast.success("Candidate added!", { id: "add_cand" });
      setNewCandidateName("");
      if (account) fetchBlockchainData(account);
    } catch (error: any) {
      toast.error(error.reason || "Failed to add candidate", { id: "add_cand" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const addWhitelist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whitelistAddress.trim() || !ethers.isAddress(whitelistAddress)) {
      return toast.error("Invalid Ethereum address");
    }
    try {
      setIsSubmitting(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
      const tx = await contract.whitelistVoter(whitelistAddress);
      toast.loading("Whitelisting voter...", { id: "wl_voter" });
      await tx.wait();
      toast.success("Voter whitelisted successfully!", { id: "wl_voter" });
      setWhitelistAddress("");
    } catch (error: any) {
      toast.error(error.reason || "Failed to whitelist", { id: "wl_voter" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const voteNormal = async (candidateId: number) => {
    try {
      setVotingForId(candidateId);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
      const tx = await contract.vote(candidateId);
      toast.loading("Casting your vote...", { id: "vote" });
      await tx.wait();
      toast.success("Vote cast successfully!", { id: "vote" });
      if (account) fetchBlockchainData(account);
    } catch (error: any) {
      toast.error(error.reason || "Failed to cast vote", { id: "vote" });
    } finally {
      setVotingForId(null);
    }
  };

  const voteGasless = async (candidateId: number) => {
    try {
      setVotingForId(candidateId);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const voterAddress = await signer.getAddress();
      
      toast.loading("Please sign the message in MetaMask...", { id: "gasless" });

      // Sign the message (the candidate ID)
      const messageHash = ethers.solidityPackedKeccak256(["uint256"], [candidateId]);
      const messageBytes = ethers.getBytes(messageHash);
      const signature = await signer.signMessage(messageBytes);

      toast.loading("Broadcasting gasless transaction via Relayer...", { id: "gasless" });

      // Simulate a backend relayer using a hardcoded wallet
      const relayerWallet = new ethers.Wallet(RELAYER_PRIVATE_KEY, provider);
      const relayerContract = new ethers.Contract(CONTRACT_ADDRESS, ABI, relayerWallet);

      const tx = await relayerContract.voteBySig(candidateId, voterAddress, signature);
      await tx.wait();

      toast.success("Gasless vote recorded successfully!", { id: "gasless" });
      if (account) fetchBlockchainData(account);
    } catch (error: any) {
      toast.error(error.reason || error.message || "Failed to cast gasless vote", { id: "gasless" });
    } finally {
      setVotingForId(null);
    }
  };

  // Timer logic
  const electionStatus = currentTime < startTime ? "Not Started" : currentTime > endTime ? "Ended" : "Live";
  const secondsLeft = electionStatus === "Not Started" 
    ? startTime - currentTime 
    : electionStatus === "Live" 
      ? endTime - currentTime 
      : 0;
  
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
  };

  const totalVotes = candidates.reduce((sum, c) => sum + c.voteCount, 0);
  const leadingCandidate = candidates.length > 0 && totalVotes > 0 
    ? candidates.reduce((prev, current) => (prev.voteCount > current.voteCount) ? prev : current) 
    : null;

  return (
    <main className="min-h-screen bg-gradient-to-b from-background to-secondary/20 pb-12">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur-md">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <CheckCircle2 className="text-primary-foreground w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">BlockVote Pro</h1>
          </div>
          
          <div className="flex items-center gap-4">
            {isAdmin && (
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium border border-primary/20">
                <ShieldAlert className="w-4 h-4" />
                Admin
              </div>
            )}
            
            {account ? (
              <div className="px-4 py-2 rounded-md bg-secondary text-secondary-foreground text-sm font-medium font-mono border">
                {account.slice(0, 6)}...{account.slice(-4)}
              </div>
            ) : (
              <Button onClick={connectWallet} disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Connect Wallet
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 mt-8 space-y-8 max-w-5xl">
        {!account ? (
          <Card className="max-w-md mx-auto text-center mt-20 border-primary/20 shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl">Connect to Vote</CardTitle>
            </CardHeader>
            <CardContent>
              <Button size="lg" className="w-full" onClick={connectWallet} disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : "Connect MetaMask"}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 space-y-6">
              
              {/* Timer Card */}
              <Card className="border-primary/20 overflow-hidden relative">
                <div className={`absolute top-0 w-full h-1 ${electionStatus === 'Live' ? 'bg-green-500 animate-pulse' : electionStatus === 'Not Started' ? 'bg-blue-500' : 'bg-red-500'}`} />
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                    <Clock className="w-4 h-4" />
                    Election Timer
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold tracking-tight font-mono mb-1">
                    {formatTime(secondsLeft)}
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`flex h-2 w-2 rounded-full ${electionStatus === 'Live' ? 'bg-green-500' : electionStatus === 'Not Started' ? 'bg-blue-500' : 'bg-red-500'}`} />
                    <span className="text-sm font-medium">{electionStatus}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Status Card */}
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-lg">Your Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-3">
                    {isWhitelisted ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    ) : (
                      <ShieldAlert className="w-5 h-5 text-red-500" />
                    )}
                    <span className="font-medium text-sm">
                      {isWhitelisted ? "Whitelisted Voter" : "Not Whitelisted"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    {hasVoted ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    ) : (
                      <Activity className="w-5 h-5 text-amber-500" />
                    )}
                    <span className="font-medium text-sm">
                      {hasVoted ? "Vote Cast" : "Not Voted Yet"}
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* Admin Panel */}
              {isAdmin && (
                <Card className="border-primary/50">
                  <CardHeader className="pb-4">
                    <CardTitle className="text-lg">Admin Control</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <form onSubmit={addCandidate} className="space-y-3">
                      <Input placeholder="Candidate Name" value={newCandidateName} onChange={(e) => setNewCandidateName(e.target.value)} />
                      <Button type="submit" size="sm" className="w-full" disabled={isSubmitting || !newCandidateName}>Add Candidate</Button>
                    </form>
                    <div className="h-px bg-border" />
                    <form onSubmit={addWhitelist} className="space-y-3">
                      <Input placeholder="Voter Address (0x...)" value={whitelistAddress} onChange={(e) => setWhitelistAddress(e.target.value)} />
                      <Button type="submit" size="sm" variant="secondary" className="w-full" disabled={isSubmitting || !whitelistAddress}>Whitelist Address</Button>
                    </form>
                  </CardContent>
                </Card>
              )}

            </div>

            <div className="md:col-span-8">
              {leadingCandidate && totalVotes > 0 && electionStatus !== "Not Started" && (
                <Card className="mb-6 bg-amber-500/10 border-amber-500/20">
                  <CardContent className="p-6 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <Award className="w-8 h-8 text-amber-500" />
                      <div>
                        <p className="text-sm font-medium text-amber-600 dark:text-amber-400">Current Leader</p>
                        <h3 className="text-2xl font-bold">{leadingCandidate.name}</h3>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-3xl font-bold">{leadingCandidate.voteCount}</p>
                      <p className="text-sm text-muted-foreground">Votes</p>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="text-xl">Candidates</CardTitle>
                  <CardDescription>
                    Cast your vote. Use standard voting (pay gas) or Gasless Voting (zero fees via Meta-Tx).
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {candidates.map((candidate) => {
                      const pct = totalVotes > 0 ? ((candidate.voteCount / totalVotes) * 100).toFixed(1) : "0.0";
                      const canVote = isWhitelisted && !hasVoted && electionStatus === "Live";
                      const isVotingThis = votingForId === candidate.id;

                      return (
                        <div key={candidate.id} className="p-4 rounded-xl border hover:border-primary/30 transition-all">
                          <div className="flex flex-col sm:flex-row justify-between gap-4">
                            <div className="flex-1">
                              <h3 className="text-lg font-semibold">{candidate.name}</h3>
                              <div className="flex justify-between text-sm text-muted-foreground mb-2 mt-1">
                                <span>{candidate.voteCount} votes</span>
                                <span>{pct}%</span>
                              </div>
                              <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                                <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                            
                            <div className="flex flex-col gap-2 shrink-0 justify-center">
                              <Button 
                                disabled={!canVote || votingForId !== null} 
                                variant={canVote ? "default" : "secondary"}
                                onClick={() => voteNormal(candidate.id)}
                                className="w-full sm:w-32 text-xs h-8"
                              >
                                {isVotingThis ? <Loader2 className="w-3 h-3 animate-spin" /> : "Vote (Gas)"}
                              </Button>
                              
                              <Button 
                                disabled={!canVote || votingForId !== null} 
                                variant={canVote ? "outline" : "secondary"}
                                onClick={() => voteGasless(candidate.id)}
                                className="w-full sm:w-32 text-xs h-8 border-primary/50 text-primary hover:bg-primary/10"
                              >
                                <Fingerprint className="w-3 h-3 mr-1.5" />
                                Gasless Vote
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {candidates.length === 0 && (
                      <p className="text-center text-muted-foreground py-12 border-2 border-dashed rounded-lg">No candidates added yet.</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
