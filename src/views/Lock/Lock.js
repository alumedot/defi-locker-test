/**
 * Unified Lock Component
 * Combines Token Lock and Liquidity Lock into a single, clean interface
 * with a tabbed navigation for switching between lock types.
 */
import React, { useState, useEffect, useCallback } from "react";
import { makeStyles } from "@material-ui/core/styles";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Chip from "@mui/material/Chip";
import Dialog from "@material-ui/core/Dialog";
import DialogTitle from "@material-ui/core/DialogTitle";
import DialogActions from "@material-ui/core/DialogActions";
import DialogContent from "@material-ui/core/DialogContent";
import DialogContentText from "@material-ui/core/DialogContentText";

// Icons
import LockIcon from "@material-ui/icons/Lock";
import MonetizationOnIcon from "@material-ui/icons/MonetizationOn";
import OpacityIcon from "@material-ui/icons/Opacity";
import AccessTimeIcon from "@material-ui/icons/AccessTime";
import AccountBalanceWalletIcon from "@material-ui/icons/AccountBalanceWallet";
import ErrorIcon from "@material-ui/icons/Error";
import InfoOutlinedIcon from "@material-ui/icons/InfoOutlined";

// Components
import GridItem from "../../components/Grid/GridItem.js";
import GridContainer from "../../components/Grid/GridContainer.js";
import Card from "../../components/Card/Card.js";
import CardHeader from "../../components/Card/CardHeader.js";
import CardBody from "../../components/Card/CardBody.js";
import CardFooter from "../../components/Card/CardFooter.js";
import CardIcon from "../../components/Card/CardIcon.js";
import Button from "../../components/CustomButtons/Button.js";
import CustomInput from "../../components/CustomInput/CustomInput.js";
import Danger from "../../components/Typography/Danger.js";
import Info from "../../components/Typography/Info.js";
import Success from "../../components/Typography/Success.js";

// Web3
import { useWeb3React } from "@web3-react/core";
import { Contract, ethers } from "ethers";
import coinAddressValidator from "coin-address-validator";
import { getDefaultProvider } from "../../components/WalletConnector.js";

// Config
import {
  TOKENLOCK_ADDRESS,
  LIQUIDITYLOCK_ADDRESS,
  TOKEN_LOCK_ABI,
  LIQUIDITY_LOCK_ABI,
  STANDARD_TOKEN_ABI,
} from "../../Config/config.js";

// Lock types enum
const LOCK_TYPES = {
  TOKEN: 0,
  LIQUIDITY: 1,
};

const styles = {
  cardCategoryWhite: {
    color: "rgba(255,255,255,.62)",
    margin: "0",
    fontSize: "14px",
    marginTop: "0",
    marginBottom: "0",
  },
  cardTitleWhite: {
    color: "#FFFFFF",
    marginTop: "0px",
    minHeight: "auto",
    fontWeight: "300",
    fontFamily: "'Roboto', 'Helvetica', 'Arial', sans-serif",
    marginBottom: "3px",
    textDecoration: "none",
  },
  tabsContainer: {
    marginBottom: "24px",
  },
  tab: {
    minHeight: "64px",
    textTransform: "none",
    fontSize: "16px",
    fontWeight: 500,
  },
  tabIcon: {
    marginRight: "8px",
  },
  statsContainer: {
    display: "flex",
    justifyContent: "space-around",
    padding: "16px 0",
    marginBottom: "16px",
    background: "linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%)",
    borderRadius: "12px",
  },
  statItem: {
    textAlign: "center",
  },
  statLabel: {
    fontSize: "12px",
    color: "#666",
    marginBottom: "4px",
  },
  statValue: {
    fontSize: "18px",
    fontWeight: "600",
    color: "#333",
  },
  infoCard: {
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    borderRadius: "12px",
    padding: "16px",
    color: "white",
  },
  infoRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "8px 0",
    borderBottom: "1px solid rgba(255,255,255,0.1)",
  },
  infoLabel: {
    fontSize: "13px",
    opacity: 0.9,
  },
  infoValue: {
    fontSize: "14px",
    fontWeight: 600,
  },
  descriptionChip: {
    marginTop: "8px",
  },
};

const useStyles = makeStyles(styles);

// Tab Panel Component
function TabPanel(props) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`lock-tabpanel-${index}`}
      aria-labelledby={`lock-tab-${index}`}
      {...other}
    >
      {value === index && <Box>{children}</Box>}
    </div>
  );
}

// Panic Withdraw Dialog Component
function PanicWithdrawDialog({ open, onClose, onConfirm }) {
  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>⚠️ Force Unlock</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Unlocking before the scheduled time will incur a <strong>penalty fee</strong>. 
          This fee will be deducted from your locked tokens.
          <br /><br />
          Are you sure you want to proceed?
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="primary">
          Cancel
        </Button>
        <Button onClick={onConfirm} color="danger">
          Confirm Force Unlock
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function Lock() {
  const classes = useStyles();
  const { account, library } = useWeb3React();

  // Tab state
  const [lockType, setLockType] = useState(LOCK_TYPES.TOKEN);

  // Form state
  const [tokenAddress, setTokenAddress] = useState("");
  const [amount, setAmount] = useState("");
  const [lockTime, setLockTime] = useState(
    new Date(new Date().getTime() - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16)
  );

  // Token info state
  const [tokenBalance, setTokenBalance] = useState("0");
  const [lockAllowance, setLockAllowance] = useState("0");
  const [lockedAmount, setLockedAmount] = useState("0");
  const [tokenSymbol, setTokenSymbol] = useState("");
  const [tokenName, setTokenName] = useState("");
  const [unlockTime, setUnlockTime] = useState("0");
  const [price, setPrice] = useState("0");
  const [penaltyFee, setPenaltyFee] = useState("0");

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [showTokenInfo, setShowTokenInfo] = useState(false);
  const [error, setError] = useState("");
  const [panicDialogOpen, setPanicDialogOpen] = useState(false);

  // Button states
  const [approveDisabled, setApproveDisabled] = useState(true);
  const [lockDisabled, setLockDisabled] = useState(true);
  const [unlockDisabled, setUnlockDisabled] = useState(true);

  // Contract state (stored in refs to avoid re-renders)
  const [decimals, setDecimals] = useState(18);
  const [rawBalance, setRawBalance] = useState(null);
  const [accountBalance, setAccountBalance] = useState(null);

  // Get contract address based on lock type and network
  const getContractAddress = useCallback(() => {
    if (!library?._network) return null;

    const chainId = library._network.chainId;
    const addresses = lockType === LOCK_TYPES.TOKEN ? TOKENLOCK_ADDRESS : LIQUIDITYLOCK_ADDRESS;

    if (chainId === 3) return addresses.eth; // Ropsten
    if (chainId === 97) return addresses.bsc; // BSC Testnet
    return addresses.eth;
  }, [library, lockType]);

  // Connect to a contract
  const connectContract = useCallback(
    (abi, address) => {
      if (!library?._network) return null;

      const isValidAddress = coinAddressValidator.validate(address, "eth", "prod");
      if (!isValidAddress) {
        setError("Invalid address format");
        return null;
      }

      try {
        const provider = getDefaultProvider();
        let contract = new Contract(address, abi, provider);
        const signer = library.getSigner();
        if (signer) {
          contract = contract.connect(signer);
        }
        return contract;
      } catch (err) {
        setError("Failed to connect to contract");
        return null;
      }
    },
    [library]
  );

  // Create lock contract
  const createLockContract = useCallback(() => {
    if (!library || !account) return null;

    const contractAddr = getContractAddress();
    if (!contractAddr) return null;

    const abi = lockType === LOCK_TYPES.TOKEN ? TOKEN_LOCK_ABI : LIQUIDITY_LOCK_ABI.lock;
    return connectContract(abi, contractAddr);
  }, [library, account, lockType, getContractAddress, connectContract]);

  // Create token contract (ERC20 or LP token)
  const createTokenContract = useCallback(
    (address) => {
      if (!library || !account) return null;

      const abi =
        lockType === LOCK_TYPES.TOKEN ? STANDARD_TOKEN_ABI : LIQUIDITY_LOCK_ABI.token;
      return connectContract(abi, address);
    },
    [library, account, lockType, connectContract]
  );

  // Fetch lock price and penalty fee
  const fetchPrice = useCallback(async () => {
    if (!account) return;

    const lock = createLockContract();
    if (!lock) return;

    try {
      const [fee, lockPrice] = await Promise.all([
        lock.penaltyfee(),
        lock.price(),
      ]);
      setPenaltyFee(fee.toString());
      setPrice(ethers.utils.formatUnits(lockPrice, 18));
    } catch (err) {
      // Silently fail - price will show as 0
    }
  }, [account, createLockContract]);

  // Fetch token info when address changes
  const fetchTokenInfo = useCallback(async () => {
    if (!tokenAddress || !account) return;

    setIsLoading(true);
    setShowTokenInfo(false);
    setError("");

    try {
      // Get account balance
      const accBalance = await library.getBalance(account);
      setAccountBalance(accBalance);

      // Validate token address has code
      const code = await library.getCode(tokenAddress);
      if (code === "0x") {
        setError("Invalid token address - no contract found");
        setIsLoading(false);
        return;
      }

      const lock = createLockContract();
      const token = createTokenContract(tokenAddress);

      if (!lock || !token) {
        setIsLoading(false);
        return;
      }

      // For liquidity locks, validate it's an LP token
      if (lockType === LOCK_TYPES.LIQUIDITY) {
        try {
          const isLp = await lock.checkLp(tokenAddress);
          if (!isLp) {
            setError("This doesn't appear to be a valid LP token");
            setIsLoading(false);
            return;
          }
        } catch (err) {
          // checkLp might not exist or fail, continue anyway
        }
      }

      const contractAddr = getContractAddress();

      // Fetch all token info in parallel
      const [
        tokenDecimals,
        balance,
        allowance,
        locked,
        symbol,
        name,
        unlockTimestamp,
      ] = await Promise.all([
        token.decimals(),
        token.balanceOf(account),
        token.allowance(account, contractAddr),
        lock.GetBalance(tokenAddress),
        token.symbol(),
        token.name(),
        lock.GetUnlockTime(tokenAddress),
      ]);

      setDecimals(tokenDecimals);
      setRawBalance(balance);
      setTokenSymbol(symbol);
      setTokenName(name);

      const formattedBalance = ethers.utils.formatUnits(balance, tokenDecimals);
      const formattedAllowance = ethers.utils.formatUnits(allowance, tokenDecimals);
      const formattedLocked = ethers.utils.formatUnits(locked, tokenDecimals);

      setTokenBalance(formattedBalance);
      setLockAllowance(formattedAllowance);
      setLockedAmount(formattedLocked);

      const date = new Date(unlockTimestamp.toNumber() * 1000);
      setUnlockTime(date.toLocaleString("en-GB"));

      // Update button states
      setApproveDisabled(parseFloat(formattedBalance) <= 0);
      setLockDisabled(parseFloat(formattedAllowance) <= 0);
      setUnlockDisabled(parseFloat(formattedLocked) <= 0);

      setShowTokenInfo(true);
    } catch (err) {
      setError("Failed to fetch token information. Please check the address.");
    } finally {
      setIsLoading(false);
    }
  }, [
    tokenAddress,
    account,
    library,
    lockType,
    createLockContract,
    createTokenContract,
    getContractAddress,
  ]);

  // Validate amount before transactions
  const validateAmount = useCallback(() => {
    if (!amount || parseFloat(amount) <= 0) {
      setError("Please enter a valid amount");
      return false;
    }

    if (parseFloat(amount) > parseFloat(tokenBalance)) {
      setError("Amount exceeds your balance");
      return false;
    }

    if (accountBalance && parseFloat(price) > parseFloat(ethers.utils.formatUnits(accountBalance, 18))) {
      setError("Insufficient balance for lock fee");
      return false;
    }

    return true;
  }, [amount, tokenBalance, accountBalance, price]);

  // Approve tokens
  const handleApprove = async () => {
    if (!validateAmount()) return;

    setIsLoading(true);
    setError("");

    try {
      const token = createTokenContract(tokenAddress);
      if (!token) {
        setIsLoading(false);
        return;
      }

      const contractAddr = getContractAddress();
      const tx = await token.approve(
        contractAddr,
        ethers.utils.parseUnits(amount, decimals)
      );
      
      // Wait for transaction confirmation (proper pattern - no memory leak)
      await tx.wait();
      setIsLoading(false);
      fetchTokenInfo();
    } catch (err) {
      setError("Approval failed. Please try again.");
      setIsLoading(false);
    }
  };

  // Lock tokens
  const handleLock = async () => {
    if (!validateAmount()) return;

    setIsLoading(true);
    setError("");

    try {
      const lock = createLockContract();
      if (!lock) {
        setIsLoading(false);
        return;
      }

      const overrides = {
        value: ethers.utils.parseUnits(price, 18),
      };

      const lockTimestamp = Date.parse(lockTime) / 1000;
      const parsedAmount = ethers.utils.parseUnits(amount, decimals);

      let tx;
      if (lockType === LOCK_TYPES.TOKEN) {
        tx = await lock.tokenLock(tokenAddress, parsedAmount, lockTimestamp, account, overrides);
      } else {
        tx = await lock.lpLock(tokenAddress, parsedAmount, lockTimestamp, account, overrides);
      }

      // Wait for transaction confirmation (proper pattern - no memory leak)
      await tx.wait();
      setIsLoading(false);
      fetchTokenInfo();
    } catch (err) {
      setError("Lock failed. Please check your inputs and try again.");
      setIsLoading(false);
    }
  };

  // Withdraw (unlock) tokens
  const handleUnlock = async () => {
    setIsLoading(true);
    setError("");

    try {
      const lock = createLockContract();
      if (!lock) {
        setIsLoading(false);
        return;
      }

      const tx = await lock.withdraw(tokenAddress);
      
      // Wait for transaction confirmation (proper pattern - no memory leak)
      await tx.wait();
      setIsLoading(false);
      fetchTokenInfo();
    } catch (err) {
      // Check if it's an unlock time error
      const errorStr = err.toString();
      if (errorStr.includes("Unlock time") || err.data?.message?.includes("Unlock time")) {
        setPanicDialogOpen(true);
      } else {
        setError("Unlock failed. The unlock time may not have passed yet.");
      }
      setIsLoading(false);
    }
  };

  // Panic withdraw (with penalty)
  const handlePanicWithdraw = async () => {
    setPanicDialogOpen(false);
    setIsLoading(true);
    setError("");

    try {
      const lock = createLockContract();
      if (!lock) {
        setIsLoading(false);
        return;
      }

      const tx = await lock.panicWithdraw(tokenAddress);
      
      // Wait for transaction confirmation (proper pattern - no memory leak)
      await tx.wait();
      setIsLoading(false);
      fetchTokenInfo();
    } catch (err) {
      setError("Force unlock failed.");
      setIsLoading(false);
    }
  };

  // Handle tab change
  const handleTabChange = (event, newValue) => {
    setLockType(newValue);
    // Reset form when switching tabs
    setTokenAddress("");
    setShowTokenInfo(false);
    setError("");
    setAmount("");
  };

  // Fetch price on mount and when lock type changes
  useEffect(() => {
    fetchPrice();
  }, [fetchPrice]);

  // Debounced fetch token info when address changes
  useEffect(() => {
    const timer = setTimeout(() => {
      if (tokenAddress.length === 42) {
        fetchTokenInfo();
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [tokenAddress, fetchTokenInfo]);

  // Tab descriptions
  const descriptions = {
    [LOCK_TYPES.TOKEN]: "Lock any ERC-20 token to build investor trust and demonstrate long-term commitment.",
    [LOCK_TYPES.LIQUIDITY]: "Lock your LP tokens to prove to investors that liquidity won't be removed (rug-pull protection).",
  };

  return (
    <GridContainer justifyContent="center">
      <GridItem xs={12} sm={12} md={8}>
        <Card>
          <CardHeader color="primary">
            <Box display="flex" alignItems="center" justifyContent="space-between">
              <Box>
                <h4 className={classes.cardTitleWhite}>
                  <LockIcon style={{ verticalAlign: "middle", marginRight: "8px" }} />
                  Locker
                </h4>
                <p className={classes.cardCategoryWhite}>
                  Secure your tokens with time-locked smart contracts
                </p>
              </Box>
              <Tooltip title="Lock fee is charged when creating a new lock">
                <Chip
                  icon={<InfoOutlinedIcon />}
                  label={`Fee: ${price} ${library?._network?.chainId === 97 ? "BNB" : "ETH"}`}
                  size="small"
                  style={{ background: "rgba(255,255,255,0.2)", color: "white" }}
                />
              </Tooltip>
            </Box>
          </CardHeader>

          <CardBody>
            {/* Lock Type Tabs */}
            <Box className={classes.tabsContainer}>
              <Tabs
                value={lockType}
                onChange={handleTabChange}
                variant="fullWidth"
                TabIndicatorProps={{
                  style: { background: "#9c27b0", height: "3px" },
                }}
              >
                <Tab
                  className={classes.tab}
                  icon={<MonetizationOnIcon />}
                  iconPosition="start"
                  label="Token Lock"
                />
                <Tab
                  className={classes.tab}
                  icon={<OpacityIcon />}
                  iconPosition="start"
                  label="Liquidity Lock"
                />
              </Tabs>
            </Box>

            {/* Description */}
            <Box mb={3} p={2} bgcolor="#f5f5f5" borderRadius="8px">
              <Info>{descriptions[lockType]}</Info>
            </Box>

            {/* Token Address Input */}
            <Box display="flex" alignItems="flex-end" mb={2}>
              <AccountBalanceWalletIcon sx={{ color: "action.active", mr: 1, my: 0.5 }} />
              <TextField
                fullWidth
                label={lockType === LOCK_TYPES.TOKEN ? "Token Address" : "LP Token Address"}
                placeholder="0x..."
                variant="standard"
                value={tokenAddress}
                onChange={(e) => setTokenAddress(e.target.value)}
              />
            </Box>

            {/* Loading State */}
            {isLoading && (
              <GridContainer justifyContent="center">
                <Box py={4}>
                  <CircularProgress />
                </Box>
              </GridContainer>
            )}

            {/* Error State */}
            {error && (
              <Box my={2}>
                <Danger>
                  <ErrorIcon style={{ verticalAlign: "middle", marginRight: "4px" }} />
                  {error}
                </Danger>
              </Box>
            )}

            {/* Token Info Display */}
            {showTokenInfo && !isLoading && (
              <>
                {/* Stats Row */}
                <Box className={classes.statsContainer}>
                  <Box className={classes.statItem}>
                    <Box className={classes.statLabel}>Your Balance</Box>
                    <Box className={classes.statValue}>
                      {parseFloat(tokenBalance).toFixed(4)}
                    </Box>
                  </Box>
                  <Box className={classes.statItem}>
                    <Box className={classes.statLabel}>Approved</Box>
                    <Box className={classes.statValue} style={{ color: "#4caf50" }}>
                      {parseFloat(lockAllowance).toFixed(4)}
                    </Box>
                  </Box>
                  <Box className={classes.statItem}>
                    <Box className={classes.statLabel}>Locked</Box>
                    <Box className={classes.statValue} style={{ color: "#9c27b0" }}>
                      {parseFloat(lockedAmount).toFixed(4)}
                    </Box>
                  </Box>
                </Box>

                {/* Amount and Time Inputs */}
                <GridContainer>
                  <GridItem xs={12} sm={6}>
                    <CustomInput
                      labelText="Amount to Lock"
                      id="lockAmount"
                      formControlProps={{ fullWidth: true }}
                      inputProps={{
                        value: amount,
                        onChange: (e) => setAmount(e.target.value),
                        type: "number",
                      }}
                    />
                  </GridItem>
                  <GridItem xs={12} sm={6}>
                    <Box mt={2}>
                      <TextField
                        label="Unlock Date & Time"
                        type="datetime-local"
                        value={lockTime}
                        onChange={(e) => setLockTime(e.target.value)}
                        disabled={lockDisabled}
                        fullWidth
                        InputLabelProps={{ shrink: true }}
                      />
                    </Box>
                  </GridItem>
                </GridContainer>
              </>
            )}
          </CardBody>

          {/* Action Buttons */}
          {showTokenInfo && !isLoading && (
            <CardFooter>
              <Button
                disabled={approveDisabled}
                onClick={handleApprove}
                color="info"
              >
                1. Approve
              </Button>
              <Button
                disabled={lockDisabled}
                onClick={handleLock}
                color="primary"
              >
                2. Lock
              </Button>
              <Button
                disabled={unlockDisabled}
                onClick={handleUnlock}
                color="success"
              >
                3. Unlock
              </Button>
            </CardFooter>
          )}
        </Card>
      </GridItem>

      {/* Info Sidebar */}
      <GridItem xs={12} sm={6} md={3}>
        <Card>
          <CardHeader color="success" stats icon>
            <CardIcon color="success">
              <AccessTimeIcon />
            </CardIcon>
          </CardHeader>
          <CardBody>
            <Box className={classes.infoCard}>
              <Box className={classes.infoRow}>
                <span className={classes.infoLabel}>Token</span>
                <span className={classes.infoValue}>
                  {tokenName ? `${tokenName} (${tokenSymbol})` : "—"}
                </span>
              </Box>
              <Box className={classes.infoRow}>
                <span className={classes.infoLabel}>Lock Fee</span>
                <span className={classes.infoValue}>{price} {library?._network?.chainId === 97 ? "BNB" : "ETH"}</span>
              </Box>
              <Box className={classes.infoRow}>
                <span className={classes.infoLabel}>Penalty Fee</span>
                <span className={classes.infoValue}>{penaltyFee}%</span>
              </Box>
              <Box className={classes.infoRow} style={{ border: "none" }}>
                <span className={classes.infoLabel}>Unlock Time</span>
                <span className={classes.infoValue}>
                  {unlockTime !== "0" ? unlockTime : "—"}
                </span>
              </Box>
            </Box>
          </CardBody>
        </Card>

        {/* Lock Type Info Card */}
        <Card>
          <CardBody>
            <Success>
              <strong>
                {lockType === LOCK_TYPES.TOKEN ? "🪙 Token Lock" : "💧 Liquidity Lock"}
              </strong>
            </Success>
            <p style={{ fontSize: "13px", color: "#666", marginTop: "8px" }}>
              {lockType === LOCK_TYPES.TOKEN
                ? "Best for team tokens, vesting schedules, and building investor confidence."
                : "Essential for proving liquidity won't be removed. Required for most launchpads."}
            </p>
          </CardBody>
        </Card>
      </GridItem>

      {/* Panic Withdraw Dialog */}
      <PanicWithdrawDialog
        open={panicDialogOpen}
        onClose={() => setPanicDialogOpen(false)}
        onConfirm={handlePanicWithdraw}
      />
    </GridContainer>
  );
}

