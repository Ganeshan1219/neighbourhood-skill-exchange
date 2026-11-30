import mongoose from 'mongoose';
const helpRequestSchema = new mongoose.Schema({
  requester:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}, helper:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},
  skillRequired:{type:String,required:true}, category:{type:String,required:true}, title:{type:String,required:true,maxLength:100}, description:{type:String,required:true,maxLength:1200},
  neighbourhood:{type:String,required:true,index:true}, urgency:{type:String,enum:['Emergency','Urgent','Normal'],default:'Normal'},
  status:{type:String,enum:['Open','Accepted','In Progress','Completed','Declined','Cancelled'],default:'Open'},
  requestedAt:{type:Date,default:Date.now}, acceptedAt:{type:Date,default:null}, completedAt:{type:Date,default:null}, responseSeconds:{type:Number,default:null},
  feedback:{rating:{type:Number,min:1,max:5},comment:{type:String,maxLength:500},submittedAt:Date}, declinedBy:[{type:mongoose.Schema.Types.ObjectId,ref:'User'}], reports:[{by:{type:mongoose.Schema.Types.ObjectId,ref:'User'},reason:String,createdAt:{type:Date,default:Date.now}}]
},{timestamps:true});
export default mongoose.model('HelpRequest',helpRequestSchema);
