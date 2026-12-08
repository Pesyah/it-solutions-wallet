import { buildSchema } from 'graphql';

export const schema = buildSchema(`
 type Query { ping: String!, user(name: String!): User }
 type User { name: String!, accounts: [Account!]!, monthlyStats: [Month!]! }
 type Account { id: Int!, currency: String!, balance: String!, available: String!, transactions: [Entry!]! }
 type Month { month: String!, currency: String!, income: String!, expense: String!, count: Int! }
 type Entry { id: Int!, amount: String!, createdAt: String!, status: String! }
 type Receipt { id: Int!, amount: String! }
 type Mutation {
  deposit(accountId: Int!, amount: String!, requestId: ID!): Receipt!
  withdraw(accountId: Int!, amount: String!, requestId: ID!): Receipt!
  transfer(from: Int!, to: Int!, amount: String!, requestId: ID!): Receipt!
 }
`);
