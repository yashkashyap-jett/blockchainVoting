// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract Voting {
    address public admin;

    uint public startTime;
    uint public endTime;

    struct Candidate {
        uint id;
        string name;
        uint voteCount;
    }

    mapping(uint => Candidate) public candidates;
    mapping(address => bool) public hasVoted;
    mapping(address => bool) public isWhitelisted;

    uint public candidateCount;

    modifier onlyAdmin() {
        require(msg.sender == admin, "Not admin");
        _;
    }

    modifier onlyDuringElection() {
        require(block.timestamp >= startTime, "Election not started");
        require(block.timestamp <= endTime, "Election ended");
        _;
    }

    event CandidateAdded(uint id, string name);
    event Voted(address voter, uint candidateId);
    event VoterWhitelisted(address voter);

    constructor(uint _start, uint _end) {
        admin = msg.sender;
        startTime = _start;
        endTime = _end;
    }

    function addCandidate(string memory name) public onlyAdmin {
        candidateCount++;
        candidates[candidateCount] = Candidate(candidateCount, name, 0);
        emit CandidateAdded(candidateCount, name);
    }

    function whitelistVoter(address voter) public onlyAdmin {
        isWhitelisted[voter] = true;
        emit VoterWhitelisted(voter);
    }

    function vote(uint candidateId) public onlyDuringElection {
        require(isWhitelisted[msg.sender], "Not whitelisted");
        require(!hasVoted[msg.sender], "You have already voted.");
        require(candidateId > 0 && candidateId <= candidateCount, "Invalid candidate ID.");

        hasVoted[msg.sender] = true;
        candidates[candidateId].voteCount++;

        emit Voted(msg.sender, candidateId);
    }

    function voteBySig(uint candidateId, address voter, bytes memory signature) public onlyDuringElection {
        require(isWhitelisted[voter], "Not whitelisted");
        require(!hasVoted[voter], "You have already voted.");
        require(candidateId > 0 && candidateId <= candidateCount, "Invalid candidate ID.");

        // Construct the message hash that was signed
        bytes32 messageHash = keccak256(abi.encodePacked(candidateId));
        bytes32 ethSignedMessageHash = keccak256(
            abi.encodePacked("\x19Ethereum Signed Message:\n32", messageHash)
        );

        address signer = recoverSigner(ethSignedMessageHash, signature);
        require(signer == voter, "Invalid signature");

        hasVoted[voter] = true;
        candidates[candidateId].voteCount++;

        emit Voted(voter, candidateId);
    }

    function recoverSigner(bytes32 _ethSignedMessageHash, bytes memory _signature) public pure returns (address) {
        (bytes32 r, bytes32 s, uint8 v) = splitSignature(_signature);
        return ecrecover(_ethSignedMessageHash, v, r, s);
    }

    function splitSignature(bytes memory sig) public pure returns (bytes32 r, bytes32 s, uint8 v) {
        require(sig.length == 65, "invalid signature length");
        assembly {
            // first 32 bytes, after the length prefix
            r := mload(add(sig, 32))
            // second 32 bytes
            s := mload(add(sig, 64))
            // final byte (first byte of the next 32 bytes)
            v := byte(0, mload(add(sig, 96)))
        }
    }

    function getCandidate(uint id) public view returns (uint, string memory, uint) {
        require(id > 0 && id <= candidateCount, "Invalid candidate ID.");
        Candidate memory c = candidates[id];
        return (c.id, c.name, c.voteCount);
    }

    function getAllCandidates() public view returns (Candidate[] memory) {
        Candidate[] memory allCandidates = new Candidate[](candidateCount);
        for (uint i = 1; i <= candidateCount; i++) {
            allCandidates[i - 1] = candidates[i];
        }
        return allCandidates;
    }

    function getRemainingTime() public view returns (uint) {
        if (block.timestamp >= endTime) {
            return 0;
        }
        return endTime - block.timestamp;
    }
}
