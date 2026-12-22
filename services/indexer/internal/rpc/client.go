package rpc

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/xpl-network/indexer/internal/model"
)

// Client talks to authoritative CometBFT RPC and Cosmos REST endpoints.
type Client struct {
	rpcBase  string
	restBase string
	http     *http.Client
}

func NewClient(rpcBase, restBase string) *Client {
	return &Client{
		rpcBase:  strings.TrimRight(rpcBase, "/"),
		restBase: strings.TrimRight(restBase, "/"),
		http:     &http.Client{Timeout: 8 * time.Second},
	}
}

func (c *Client) getJSON(ctx context.Context, url string, dst any) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("GET %s returned HTTP %d", url, resp.StatusCode)
	}
	return json.NewDecoder(resp.Body).Decode(dst)
}

func (c *Client) Status(ctx context.Context) (chainID string, latestHeight int64, err error) {
	var res struct {
		Result struct {
			NodeInfo struct {
				Network string `json:"network"`
			} `json:"node_info"`
			SyncInfo struct {
				LatestBlockHeight string `json:"latest_block_height"`
			} `json:"sync_info"`
		} `json:"result"`
	}
	if err := c.getJSON(ctx, c.rpcBase+"/status", &res); err != nil {
		return "", 0, err
	}
	h, err := strconv.ParseInt(res.Result.SyncInfo.LatestBlockHeight, 10, 64)
	if err != nil {
		return "", 0, err
	}
	return res.Result.NodeInfo.Network, h, nil
}

func (c *Client) Block(ctx context.Context, height int64) (model.Block, error) {
	var res struct {
		Result struct {
			BlockID struct {
				Hash string `json:"hash"`
			} `json:"block_id"`
			Block struct {
				Header struct {
					Height          string `json:"height"`
					Time            string `json:"time"`
					ProposerAddress string `json:"proposer_address"`
					LastBlockID     struct {
						Hash string `json:"hash"`
					} `json:"last_block_id"`
				} `json:"header"`
				Data struct {
					Txs []string `json:"txs"`
				} `json:"data"`
			} `json:"block"`
		} `json:"result"`
	}
	if err := c.getJSON(ctx, fmt.Sprintf("%s/block?height=%d", c.rpcBase, height), &res); err != nil {
		return model.Block{}, err
	}
	t, _ := time.Parse(time.RFC3339Nano, res.Result.Block.Header.Time)
	return model.Block{
		Height:    height,
		Hash:      res.Result.BlockID.Hash,
		PrevHash:  res.Result.Block.Header.LastBlockID.Hash,
		BlockTime: t,
		Proposer:  res.Result.Block.Header.ProposerAddress,
		TxCount:   len(res.Result.Block.Data.Txs),
	}, nil
}

func (c *Client) BlockTxs(ctx context.Context, height int64, blockTime time.Time) ([]model.Transaction, error) {
	var res struct {
		TxResponses []struct {
			TxHash    string `json:"txhash"`
			Code      int    `json:"code"`
			RawLog    string `json:"raw_log"`
			GasWanted string `json:"gas_wanted"`
			GasUsed   string `json:"gas_used"`
			Tx        struct {
				Body struct {
					Memo     string           `json:"memo"`
					Messages []map[string]any `json:"messages"`
				} `json:"body"`
				AuthInfo struct {
					Fee struct {
						Amount []struct {
							Denom  string `json:"denom"`
							Amount string `json:"amount"`
						} `json:"amount"`
					} `json:"fee"`
				} `json:"auth_info"`
			} `json:"tx"`
		} `json:"tx_responses"`
	}
	url := fmt.Sprintf("%s/cosmos/tx/v1beta1/txs?query=tx.height%%3D%d&pagination.limit=100", c.restBase, height)
	if err := c.getJSON(ctx, url, &res); err != nil {
		return nil, err
	}
	out := make([]model.Transaction, 0, len(res.TxResponses))
	for i, r := range res.TxResponses {
		gw, _ := strconv.ParseInt(r.GasWanted, 10, 64)
		gu, _ := strconv.ParseInt(r.GasUsed, 10, 64)
		fee := "0"
		for _, fc := range r.Tx.AuthInfo.Fee.Amount {
			if fc.Denom == "uxpl" {
				fee = fc.Amount
				break
			}
		}
		tx := model.Transaction{
			TxHash:    r.TxHash,
			Height:    height,
			TxIndex:   i,
			Code:      r.Code,
			RawLog:    r.RawLog,
			GasWanted: gw,
			GasUsed:   gu,
			FeeUxpl:   fee,
			MsgType:   "unknown",
			Memo:      r.Tx.Body.Memo,
			BlockTime: blockTime,
		}
		if len(r.Tx.Body.Messages) > 0 {
			msg := r.Tx.Body.Messages[0]
			if mt, ok := msg["@type"].(string); ok {
				tx.MsgType = mt
			}
			if from, ok := msg["from_address"].(string); ok {
				tx.Sender = from
			}
			if to, ok := msg["to_address"].(string); ok {
				tx.Recipient = to
			}
			if arr, ok := msg["amount"].([]any); ok && len(arr) > 0 {
				if first, ok := arr[0].(map[string]any); ok {
					if amt, ok := first["amount"].(string); ok {
						tx.AmountUxpl = amt
					}
					if dn, ok := first["denom"].(string); ok {
						tx.Denom = dn
					}
				}
			}
		}
		out = append(out, tx)
	}
	return out, nil
}

func (c *Client) Validators(ctx context.Context) ([]model.Validator, error) {
	var res struct {
		Validators []struct {
			OperatorAddress string `json:"operator_address"`
			Status          string `json:"status"`
			Jailed          bool   `json:"jailed"`
			Tokens          string `json:"tokens"`
			Description     struct {
				Moniker string `json:"moniker"`
			} `json:"description"`
			Commission struct {
				CommissionRates struct {
					Rate string `json:"rate"`
				} `json:"commission_rates"`
			} `json:"commission"`
		} `json:"validators"`
	}
	if err := c.getJSON(ctx, c.restBase+"/cosmos/staking/v1beta1/validators", &res); err != nil {
		return nil, err
	}
	out := make([]model.Validator, 0, len(res.Validators))
	for _, v := range res.Validators {
		out = append(out, model.Validator{
			OperatorAddress: v.OperatorAddress,
			Moniker:         v.Description.Moniker,
			Status:          v.Status,
			Jailed:          v.Jailed,
			TokensUxpl:      v.Tokens,
			CommissionRate:  v.Commission.CommissionRates.Rate,
			UpdatedAt:       time.Now().UTC(),
		})
	}
	return out, nil
}
