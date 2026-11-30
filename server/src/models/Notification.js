import mongoose from 'mongoose';
const schema=new mongoose.Schema({user:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},title:String,message:String,request:{type:mongoose.Schema.Types.ObjectId,ref:'HelpRequest'},read:{type:Boolean,default:false}},{timestamps:true});
export default mongoose.model('Notification',schema);
