import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import axios from 'axios';
import './App.css';

// CORRECT CONTRACT ADDRESS
const CONTRACT_ADDRESS = '0xF5A4A407B82574B91b7CD3f6ECDADeB59A6dc7Fa';

const CONTRACT_ABI = [
  'function totalSupply() view returns (uint256)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function ownerOf(uint256 tokenId) view returns (address)',
];

function App() {
  const [provider, setProvider] = useState(null);
  const [account, setAccount] = useState(null);
  const [nfts, setNfts] = useState([]);
  const [filteredNfts, setFilteredNfts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [traits, setTraits] = useState({});
  const [selectedFilters, setSelectedFilters] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // FIXED: Disable ENS on BNB Chain
  const connectWallet = async () => {
    if (!window.ethereum) {
      setError('Please install MetaMask!');
      return;
    }

    try {
      // This line fixes the "network does not support ENS" error
      const ethProvider = new ethers.BrowserProvider(window.ethereum, "any");

      await ethProvider.send("eth_requestAccounts", []);
      const signer = await ethProvider.getSigner();
      const address = await signer.getAddress();

      setProvider(ethProvider);
      setAccount(address);
      setError('');
    } catch (err) {
      setError('Wallet connection failed: ' + err.message);
    }
  };

  const fetchNfts = async () => {
    if (!provider) return;
    setLoading(true);
    setError('');

    try {
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider);
      const total = Number(await contract.totalSupply());

      const fetched = [];

      for (let id = 0; id < total; id++) {
        const uri = await contract.tokenURI(id);
        const gatewayUri = uri.replace('ipfs://', 'https://ipfs.io/ipfs/');
        const { data } = await axios.get(gatewayUri);

        const nft = {
          tokenId: id,
          name: data.name || `Certificate #${id}`,
          description: data.description || '',
          image: data.image?.replace('ipfs://', 'https://ipfs.io/ipfs/') || '',
          attributes: data.attributes || [],
        };

        fetched.push(nft);

        // Build trait filters
        data.attributes?.forEach(attr => {
          if (!traits[attr.trait_type]) traits[attr.trait_type] = new Set();
          traits[attr.trait_type].add(attr.value);
        });
      }

      const traitObj = Object.fromEntries(
        Object.entries(traits).map(([k, v]) => [k, Array.from(v)])
      );
      setTraits(traitObj);
      setNfts(fetched);
      setFilteredNfts(fetched);
    } catch (err) {
      console.error(err);
      setError('Failed to load NFTs: ' + err.message);
    }
    setLoading(false);
  };

  // Search + Filter logic (same as before)
  useEffect(() => {
    let results = [...nfts];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      results = results.filter(nft =>
        nft.tokenId.toString().includes(term) ||
        nft.name.toLowerCase().includes(term) ||
        nft.description.toLowerCase().includes(term)
      );
    }

    Object.entries(selectedFilters).forEach(([type, value]) => {
      if (value) {
        results = results.filter(nft =>
          nft.attributes.some(a => a.trait_type === type && a.value === value)
        );
      }
    });

    setFilteredNfts(results);
  }, [searchTerm, selectedFilters, nfts]);

  return (
    <div className="app">
      <h1>Student NFT Certificate Gallery</h1>

      {!account ? (
        <button onClick={connectWallet}>Connect MetaMask</button>
      ) : (
        <>
          <p>Connected: {account.slice(0, 6)}...{account.slice(-4)}</p>
          <button onClick={fetchNfts}>Load My Certificates</button>
        </>
      )}

      {error && <p style={{ color: 'red' }}>{error}</p>}
      {loading && <p>Loading certificates...</p>}

      {/* Search & Filters */}
蘭      {nfts.length > 0 && (
        <>
          <div style={{ margin: '20px 0' }}>
            <input
              type="text"
              placeholder="Search certificates..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ padding: 10, width: 300 }}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 20 }}>
            {Object.entries(traits).map(([type, values]) => (
              <select
                key={type}
                onChange={(e) => setSelectedFilters(prev => ({ ...prev, [type]: e.target.value || null }))}
              >
                <option value="">{type}</option>
                {values.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            ))}
            {Object.keys(selectedFilters).length > 0 && (
              <button onClick={() => setSelectedFilters({})}>Clear Filters</button>
            )}
          </div>

          <div className="gallery">
            {filteredNfts.map(nft => (
              <div key={nft.tokenId} className="nft-card">
                {nft.image && <img src={nft.image} alt={nft.name} />}
                <h3>{nft.name}</h3>
                <p><small>Certificate #{nft.tokenId}</small></p>
                {nft.description && <p>{nft.description}</p>}
                {nft.attributes.length > 0 && (
                  <ul>
                    {nft.attributes.map((a, i) => (
                      <li key={i}><strong>{a.trait_type}:</strong> {a.value}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default App;