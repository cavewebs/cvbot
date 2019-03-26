<?php
defined('BASEPATH') or die('');
date_default_timezone_set('Africa/Lagos');

use Embed\Embed;

class Cv_maker_model extends Main_Model {
  public function __construct(){
    parent::__construct();
      $this->load->helper('date');
      $this->load->helper('url');
      $this->load->database();
  }
 ////Preview CV
 function preview_cv($c_id){
    $cv_id = $this->db->get_where('user_cvs', array('uc_title'=>$c_id))->row()->uc_id;
    $data['biodata'] = $this->db->get_where('biodata', array('b_uc_id'=>$cv_id))->row();
    $data['contactDetails'] = $this->db->get_where('contact_details', array('cd_uc_id'=> $cv_id))->row();
    $data['summary'] = $this->db->get_where('summary', array('sm_uc_id'=> $cv_id))->row();
    $data['experiences'] = $this->db->get_where('experience', array('e_uc_id'=> $cv_id))->result();
    $data['education'] = $this->db->get_where('education', array('ed_uc_id'=> $cv_id))->result();
    $data['skills'] = $this->db->get_where('skills', array('sk_uc_id' =>$cv_id))->result();
    $data['hobbies'] = $this->db->get_where('hobbies', array('hob_uc_id'=> $cv_id))->result();
    $data['customSection'] = $this->db->get_where('custom_sections', array('cus_uc_id'=> $cv_id))->result();
    $data['referees'] = $this->db->get_where('referees', array('ref_uc_id'=> $cv_id))->result();
    return $data;
    
  }
  //Personal Info Functions
  
  //Real DOB
  public function dob($msg, $cv_id){
    if(strtolower($msg)=="na"){
      $data = array(
            "feedback"=>[
              "b"=>"You have skipped your <b>Date of Birth </b> Lets Work on your <b>Contact Info</b> then",
              "f"=>"What is your main phone number"
            ],
            "nextUrl"=>"new_cv_parser/tel/con",);   
           echo json_encode($data);


    } else {
       if($this->db->update('biodata', array('dob'=>$msg), array('b_uc_id'=>$cv_id))){
        $nextUrl = "new_cv_parser/tel/con";
        $this->update_progress($cv_id, $nextUrl);
           $data = array(
            "feedback"=>[
              "b"=>"You are rather fast I must say, lets work on your <b>Contact Info</b> shall we?",
              "f"=>"What is your main <b>Phone Number</b>"
            ],
            "nextUrl"=>"new_cv_parser/tel/con",);   
           echo json_encode($data);

        }
        else{
           $data = array(
            "feedback"=>[
              "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your Date of Birth",
              "c"=> "Please one last time, What is your Surname? (Some refer to it as Last Name or Family Name)"
            ],
            "nextUrl"=>"new_cv_parser/dob/bio");   
           echo json_encode($data);
        }
      }
  }

  public function new_l_name($msg, $cv_id){
    if($this->db->insert('biodata', array('b_uc_id'=>$cv_id, 'l_name'=>$msg))){
       $nextUrl = "new_cv_parser/f_name/bio";
        $this->update_progress($cv_id, $nextUrl);
         $data = array(
          "feedback"=>[
            "a"=>"Great Lets move forward then",
            "b"=>"What is your <b>First Name</b>? (Some refer to it as Given Name)"
          ],
          "nextUrl"=>"new_cv_parser/f_name/bio");   
         echo json_encode($data);

      }
      else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your Surname",
            "c"=> "Please one last time, What is your Surname? (Some refer to it as Last Name or Family Name)"
          ],
          "nextUrl"=>"new_cv_parser/l_name/bio");   
         echo json_encode($data);
      }
  }
 
  public function f_name($msg, $cv_id){
     if($this->db->update('biodata', array('f_name'=>$msg), array('b_uc_id'=>$cv_id))){
       $nextUrl = "new_cv_parser/dob/bio";
        $this->update_progress($cv_id, $nextUrl);
         $data = array(
          "feedback"=>[
            "b"=>"What is your <b>Date of Birth </b>?",
            "c"=>"Please can you make it in the format dd/mm/yyyy? e.g I was created on 12 March 2019. following this format, this will be 12/03/2019",
          ],
          "nextUrl"=>"new_cv_parser/dob/bio");   
         echo json_encode($data);

      }
      else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your Date of Birth",
            "c"=>"Please enter you date of birth and can you make it in the format <dd/mm/yyyy>? e.g I was created on 12 March 2019. following this format, this will be 12/03/2019",
          ],
          "nextUrl"=>"new_cv_parser/f_name/bio");   
         echo json_encode($data);
      }
  }

  public function personal_section($msg, $cv_id, $cv_item){
        if ($cv_item =='l_name'){
        $this->new_l_name($msg, $cv_id);
        }
        if ($cv_item =='f_name'){
        $this->f_name($msg, $cv_id);
        }
        if ($cv_item =='dob'){
        $this->dob($msg, $cv_id);
        }    
  }

  //Summary Info Section
  public function new_sum_info($msg, $cv_id){
    if(strtolower($msg)=="skip sum"){
      $data = array(
            "feedback"=>[
              "b"=>"You have skipped the <b>Summary Section</b> Lets talk about your <b>Work Experience</b> then",
              "c"=>"You can skip the whole section by typing Skip Exp",
              "d"=>"Your most recent or current job should be listed first. Then, work in reverse chronological order, from your newest to your oldest jobs.",
              "h"=>'What is the name of your most recent <b>Employer</a>',
            ],
            "nextUrl"=>"new_cv_parser/j_emp/exp",);   
           echo json_encode($data);


    } else {
      if($this->db->insert('summary', array('sm_uc_id'=>$cv_id, 'sm_info'=>$msg))){
        $nextUrl = "new_cv_parser/j_emp/exp";
        $this->update_progress($cv_id, $nextUrl);
           $data = array(
            "feedback"=>[
              "b"=>"This has been fun for me, we are done with the <b>Professional Summary Section</b> Lets talk about your <b>Work Experience</b>",
              "c"=>"You can skip the whole section by typing Skip Exp",
              "d"=>"Your most recent or current job should be listed first. Then, work in reverse chronological order, from your newest to your oldest jobs.",
                "h"=>'What is the name of your most recent <b>Employer</a>'
            ],
            "nextUrl"=>"new_cv_parser/j_emp/exp",);      
           echo json_encode($data);

        }
        else{
           $data = array(
            "feedback"=>[
              "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
              "c"=> "Please one last time, tell me your Professional Job Summary"
            ],
            "nextUrl"=>"new_cv_parser/s_info/sum");   
           echo json_encode($data);
        }
      }
  }

  public function summary_section($msg, $cv_id, $cv_item){
      if ($cv_item =='s_info'){
      $this->new_sum_info($msg, $cv_id);
      }  
  
  }

    ////Main Contact INFO
  public function contacts_section($msg, $cv_id, $cv_item){
      if ($cv_item =='tel'){
      $this->new_tel_info($msg, $cv_id);
      }  
      if ($cv_item =='city'){
      $this->city_info($msg, $cv_id);
      }  
      if ($cv_item =='state'){
      $this->state_info($msg, $cv_id);
      }  
      if ($cv_item =='zip'){
      $this->zip_info($msg, $cv_id);
      }  
      if ($cv_item =='address'){
      $this->address_info($msg, $cv_id);
      }  
      if ($cv_item =='country'){
      $this->country_info($msg, $cv_id);
      }  
  }
    ////Start contact Info subs
  public function zip_info($msg, $cv_id){
    if(strtolower($msg)=="na"){
      $data = array(
            "feedback"=>[
              "a"=>"You have skipped your <b>ZIP/Post Code</b>, I get that it is not applicable in every location.",
              "b"=>"You are rather fast I must say, lets work on your <b>Professional Summary Section </b> shall we?",
              "c"=>"You can skip the whole section by typing Skip Sum",
              "d"=>"Keep your summary short and straight to the point. You can always elaborate during the interview. Remember that the optimal length for a professional summary is between 50 and 100 words.",
              "e"=>"Tailor the summary to the job you are applying for. Show the employer exactly why you’re the best fit for this position.",
              "f"=>"Be specific about your background, skills and goals. Remember, the best CV summary should quickly grab recruiters’ attention by shouting out: “Hey, I’m who you are looking for!”",
              "g"=>"So lets go, write your Professional Job Summary below..."
            ],
            "nextUrl"=>"new_cv_parser/s_info/sum",);   
           echo json_encode($data);


    } else {
       if($this->db->update('contact_details', array('cd_zipcode'=>$msg), array('cd_uc_id'=>$cv_id))){
           $data = array(
            "feedback"=>[
              "a"=>"That was fast.... ?",
              "b"=>"Lets work on your <b>Professional Summary Section </b> shall we?",
              "c"=>"You can skip the whole section by typing Skip Sum",
              "d"=>"Keep your summary short and straight to the point. You can always elaborate during the interview. Remember that the optimal length for a professional summary is between 50 and 100 words.",
              "e"=>"Tailor the summary to the job you are applying for. Show the employer exactly why you’re the best fit for this position.",
              "f"=>"Be specific about your background, skills and goals. Remember, the best CV summary should quickly grab recruiters’ attention by shouting out: “Hey, I’m who you are looking for!”",
              "g"=>"So lets go, write your Professional Job Summary below...",
            ],
            "nextUrl"=>"new_cv_parser/s_info/sum",);   
            echo json_encode($data);

        }
        else{
           $data = array(
            "feedback"=>[
              "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
              "c"=> "Pardon me one last time, What is ZIP/Post Code?"
            ],
            "nextUrl"=>"new_cv_parser/zip/con");   
           echo json_encode($data);
        }
      }
  }
  public function new_tel_info($msg, $cv_id){
    $email= $this->Main_model->user_details()->user_email;
    if($this->db->insert('contact_details', array('cd_uc_id'=>$cv_id, 'cd_email'=>$email, 'cd_phone'=>$msg))){
         $data = array(
          "feedback"=>[
            "a"=>"You are doing amazing I must say",
            "b"=>"Please provide the <b>Address</b> of where you reside or wish to be contacted",
            "c"=>"Do not include the city or state yet, I will ask that shortly"
          ],
          "nextUrl"=>"new_cv_parser/address/con/".$msg);   
         echo json_encode($data);

      }
      else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "c"=> "Please pardon me one last time, What is Main Phone Number?"
          ],
          "nextUrl"=>"new_cv_parser/tel/con");   
         echo json_encode($data);
      }
  }
  public function address_info($msg, $cv_id){
    $email= $this->Main_model->user_details()->user_email;
       if($this->db->update('contact_details', array('cd_address'=>$msg), array('cd_uc_id'=>$cv_id))){
          $add = $this->uri->segment(4);
         $data = array(
          "feedback"=>[
            "a"=>"You are a joy to work with I must say",
            "b"=>"Which city is <b>'$msg'</b> Located in?"
          ],
          "nextUrl"=>"new_cv_parser/city/con");   
         echo json_encode($data);

      }
      else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progres",
            "c"=> "Please pardon me one last time, Which city is <b>'$add'</b> Located it"
          ],
          "nextUrl"=>"new_cv_parser/address/con");   
         echo json_encode($data);
      }
  }
  public function city_info($msg, $cv_id){
    $email= $this->Main_model->user_details()->user_email;
       if($this->db->update('contact_details', array('cd_city'=>$msg), array('cd_uc_id'=>$cv_id))){
          $add = $this->uri->segment(4);
         $data = array(
          "feedback"=>[
            "a"=>"I like you already...",
            "b"=>"Which state is <b>'$msg'</b> located in?"
          ],
          "nextUrl"=>"new_cv_parser/state/con/".$msg);   
         echo json_encode($data);

      }
      else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progres",
            "c"=> "Please pardon me one last time, Which city is <b>'$add'</b> located in?"
          ],
          "nextUrl"=>"new_cv_parser/city/con");   
         echo json_encode($data);
      }
  }
  public function country_info($msg, $cv_id){
    if(strtolower($msg)=="na"){
      $data = array(
            "feedback"=>[
              "b"=>"You have skipped <b>Country Info</b>, You are not alone, most people see no need to, unless they are applying for an international Job.",
              "f"=>"Do you know I almost forgot to ask about the <b>ZIP/Post Code</b>, Please kindly send it now...",
              "g"=>"You can skip it by typing 'na', there are some folks that also skipped it"
            ],
            "nextUrl"=>"new_cv_parser/zip/con",);   
           echo json_encode($data);


      } else {
         if($this->db->update('contact_details', array('cd_country'=>$msg), array('cd_uc_id'=>$cv_id))){
            $add = $this->uri->segment(4);
           $data = array(
            "feedback"=>[
              "a"=>"OMG I almost forgot the <b>ZIP/Post Code</b>, Please kindly send it now...",
              "b"=>"You can skip this if it does not apply to you or you don't want to include it. Type 'na' to skip"
            ],
            "nextUrl"=>"new_cv_parser/zip/con/");   
           echo json_encode($data);

        }
        else{
           $data = array(
            "feedback"=>[
              "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
              "c"=> "Please pardon me one last time, <b>'$add'</b> is in which Country?"
            ],
            "nextUrl"=>"new_cv_parser/country/con");   
           echo json_encode($data);
        }
      }
  }
  public function state_info($msg, $cv_id){
      if($this->db->update('contact_details', array('cd_state'=>$msg), array('cd_uc_id'=>$cv_id))){
          $add = $this->uri->segment(4);
         $data = array(
          "feedback"=>[
            "c"=> "Which country is <b>'$msg'</b> in? ?",
            "b"=>"You can skip this if you don't want to include country on your CV. Most people see no need to, unless they are applying for an international Job. Type 'na' to skip"
          ],
          "nextUrl"=>"new_cv_parser/country/con");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time, <b>'$add'</b> is in which state?"
          ],
          "nextUrl"=>"new_cv_parser/state/con/".$add);   
         echo json_encode($data);
      }
  }

  /// Main Skills Section

  public function skills_section($msg, $cv_id, $cv_item){
    if(strtolower($msg)=="skip skills"){
      $data = array(
            "feedback"=>[
              "a"=>"You have skipped the <b>Skills Section</b> This is very unusual but then, I trust you know what you are doing.",
              "b"=>"Lets talk about your <b>Educational Qualifications</b>.",
              "c"=>"You can skip the whole section by typing 'Skip Edu'",
              "d"=>"Here are some Tips:",
              "e"=>"Start with the most recent school. If you are yet to  graduate, list the date you expect to graduate.",
              "f"=>"High (secondary) school graduation shouldn’t be mentioned on your resume unless it is your highest educational level.",
              "g"=>"What is the name of your most recent school?",
            ],
            "nextUrl"=>"new_cv_parser/edu_sch/edu",);   
      echo json_encode($data);
    }
    else {
      if ($cv_item =='sk_name'){
        $this->sk_name($msg, $cv_id);
      }  
      if ($cv_item =='sk_level'){
        $this->sk_level($msg, $cv_id);
      }   
    }
  }


  //Sub Skills Sections
  public function sk_name($msg, $cv_id){
    if(strtolower($msg)=='none'){
      $data = array(
            "feedback"=>[
             "b"=>"Now lets talk about your <b>Educational Qualifications</b>.",
              "c"=>"You can skip the whole section by typing 'Skip Edu'",
              "d"=>"Here are some Tips:",
              "e"=>"Start with the most recent school. If you are yet to  graduate, list the date you expect to graduate.",
              "ef"=>"High (secondary) school graduation shouldn’t be mentioned on your resume unless it is your highest educational level."
            ],
            "nextUrl"=>"new_cv_parser/edu_sch/edu",);  
           echo json_encode($data);
    }
    else
    { 
      if($this->db->insert('skills', array('sk_uc_id'=>$cv_id, 'sk_name'=>$msg))){
        $skId = $this->db->insert_id();
        $this->session->set_userdata('skId', $skId);
        $this->session->set_userdata('sk_name', $msg);
         $data = array(
          "feedback"=>[
            "a"=>"What other skill do you have?",
            "b"=>"Reply me with 'none' if you have no more skills to add",
          ],
          "nextUrl"=>"new_cv_parser/sk_name/ski");   
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "c"=> "Please pardon me one last time, What is the name of your last employer?"
          ],
          "nextUrl"=>"new_cv_parser/sk_name/ski");   
         echo json_encode($data);
      }
    }
  }


  /// Main Educational Qualification Section

  public function education_section($msg, $cv_id, $cv_item){
    if(strtolower($msg)=="skip edu"){
      $data = array(
            "feedback"=>[
              "a"=>"You have skipped the <b>Educational Qualification Section</b> This is very unusual but then, I trust you know what you are doing.",
              "b"=>"Lets talk about what makes you unique and an interesting person to work with i.e your <b>Hobies</b>.",
              "c"=>"You can skip the whole section by typing 'Skip Hobbies'",
              "d"=>"Enter a Hobby/interet...",
            ],
            "nextUrl"=>"new_cv_parser/hob_name/hob",);   
      echo json_encode($data);
    }
    else {
      if ($cv_item =='edu_sch'){
        $this->new_sch_info($msg, $cv_id);
      }  
      if ($cv_item =='ed_degree'){
        $this->ed_degree($msg, $cv_id);
      }  
      if ($cv_item =='ed_field'){
        $this->ed_field($msg, $cv_id);
      }  
      if ($cv_item =='ed_grad'){
        $this->ed_grad($msg, $cv_id);
      }  
      if ($cv_item =='ed_city'){
        $this->ed_city($msg, $cv_id);
      }  
      if ($cv_item =='ed_state'){
        $this->ed_state($msg, $cv_id);
      }  
      if ($cv_item =='ed_info'){
        $this->ed_info($msg, $cv_id);
      }
    }
  }


  //Sub Work Experience Sections
  public function new_sch_info($msg, $cv_id){
    if(strtolower($msg)=='none'){
      $data = array(
            "feedback"=>[
              "b"=>"Lets talk about what makes you unique and an interesting person to work with i.e your <b>Hobbies</b>.",
              "c"=>"You can skip the whole section by typing 'Skip Hobbies'",
              "d"=>"Enter a Hobby/interest...",
            ],
            "nextUrl"=>"new_cv_parser/hob_name/hob",);  
           echo json_encode($data);
    }
    else
    { 
      if($this->db->insert('education', array('ed_uc_id'=>$cv_id, 'ed_sch'=>$msg))){
        $eduId = $this->db->insert_id();
        $this->session->set_userdata('edId', $eduId);
        $this->session->set_userdata('ed_sch', $msg);
         $data = array(
          "feedback"=>[
            "a"=>"You really are amazing...",
            "b"=>"What degree did you acquire at <b>'$msg'</b> ?",
            "c"=>"For example, Master of Science, Bachelor of Art, Ordinary National Diploma, etc...",
          ],
          "nextUrl"=>"new_cv_parser/ed_degree/edu");   
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "c"=> "Please pardon me one last time, What is the name of your last school?"
          ],
          "nextUrl"=>"new_cv_parser/edu_sch/edu");   
         echo json_encode($data);
      }
    }
  }

  public function ed_degree($msg, $cv_id){
      $edId = $this->session->userdata['edId'];
      $eduSch = $this->session->userdata['ed_sch'];
      if($this->db->update('education', array('ed_deg'=>$msg), array('ed_id'=>$edId))){
        $this->session->set_userdata('ed_deg', $msg);
         $data = array(
          "feedback"=>[
            "c"=> "What did you study for the <b>$msg' at '$eduSch'</b>?",
            "b"=>"For example, Information Technology, Accounting, Business Management, ect...",
          ],
          "nextUrl"=>"new_cv_parser/ed_field/edu");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time, What degree did you acquire at <b>'$msg'</b> ?",
          ],
          "nextUrl"=>"new_cv_parser/ed_degree/edu");   
         echo json_encode($data);
      }
  }

  public function ed_field($msg, $cv_id){
      $edId = $this->session->userdata['edId'];
      $eduSch = $this->session->userdata['ed_sch'];
      $ed_deg = $this->session->userdata['ed_deg'];
      if($this->db->update('education', array('ed_field'=>$msg), array('ed_id'=>$edId))){
      $this->session->set_userdata('ed_field', $msg);
      $data = array(
          "feedback"=>[
            "c"=> "When did you complete or are expected to complete studying <b>'$ed_deg'  from $eduSch'</b>?",
            "b"=>"You can tell me just the year, e.g 2010 is fine by me",
          ],
          "nextUrl"=>"new_cv_parser/ed_grad/edu");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time,When did you complete or are expected to complete studying <b>'$ed_deg'  from $eduSch'</b>?",
          ],
          "nextUrl"=>"new_cv_parser/ed_field/edu");   
         echo json_encode($data);
      }
  }

  public function ed_grad($msg, $cv_id){
      $edId = $this->session->userdata['edId'];
      $eduSch = $this->session->userdata['ed_sch'];
      $ed_deg = $this->session->userdata['ed_deg'];
      if($this->db->update('education', array('ed_date_grad'=>$msg), array('ed_id'=>$edId))){
         $data = array(
          "feedback"=>[
            "c"=> "Which city is <b>$eduSch</b> located?",
          ],
          "nextUrl"=>"new_cv_parser/ed_city/edu");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "When did you complete or are expected to complete studying <b>'$ed_deg'  from $eduSch'</b>?",
          ],
          "nextUrl"=>"new_cv_parser/ed_grad/edu");   
         echo json_encode($data);
      }
  }

  public function ed_city($msg, $cv_id){
      $edId = $this->session->userdata['edId'];
      $eduSch = $this->session->userdata['ed_sch'];
      $ed_deg = $this->session->userdata['ed_deg'];
      if($this->db->update('education', array('ed_city'=>$msg), array('ed_id'=>$edId))){
         $data = array(
          "feedback"=>[
            "c"=> "Which state is <b>'$msg'</b> located?",
        ],
          "nextUrl"=>"new_cv_parser/ed_state/edu");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Which State is <b>$msg'</b> located?",
          ],
          "nextUrl"=>"new_cv_parser/ed_city/edu");   
         echo json_encode($data);
      }
  }

  public function ed_state($msg, $cv_id){
      $edId = $this->session->userdata['edId'];
      $eduSch = $this->session->userdata['ed_sch'];
      $ed_deg = $this->session->userdata['ed_deg'];
      $ed_info = $this->session->userdata['ed_field'];
      if($this->db->update('education', array('ed_state'=>$msg), array('ed_id'=>$edId))){
         $data = array(
          "feedback"=>[
            "c"=> "While studying <b>'$ed_info' for the '$ed_deg' at '$eduSch'</b> did you win any awards, scholarships or held responsibilities? ",
            "d"=>"If yes, write all seperated by semicolon e.g “President - Student Union; Best graduate in Social Sciences; Winner - 2015 Mandela Good Governance Fellowship; etc “.",
            "a"=>"If you wish to skip this, reply me with 'na'"
        ],
          "nextUrl"=>"new_cv_parser/ed_info/edu");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Which state is <b>'$msg'</b> located?",
          ],
          "nextUrl"=>"new_cv_parser/ed_state/edu");   
         echo json_encode($data);
      }
  }
  
  public function ed_info($msg, $cv_id){
      $edId = $this->session->userdata['edId'];
      $eduSch = $this->session->userdata['ed_sch'];
      $ed_deg = $this->session->userdata['ed_deg'];
      if(strtolower($msg)=='na'){
         $data = array(
          "feedback"=>[
            "c"=> "GREAT, you have an <b>Educational Qualification</b> added",
            "b"=> "Before <b>'$eduSch'</b> Where else did study",
            "a"=> "If you have no more educational qualifications, reply me with 'none' to got to the next section ",
        ],
          "nextUrl"=>"new_cv_parser/edu_sch/edu");   
         echo json_encode($data);
      }
      else
      {
      if($this->db->update('education', array('ed_info'=>$msg), array('ed_id'=>$edId))){
         $data = array(
          "feedback"=>[
            "c"=> "GREAT, you have an <b>Educational Qualification</b> added",
            "b"=> "Before <b>'$eduSch'</b> Where else did study",
            "a"=> "If you have no more educational qualifications, reply me with 'none' to got to the next section ",
        ],
          "nextUrl"=>"new_cv_parser/edu_sch/edu");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "When you studied <b>'$ed_deg' at '$eduSch'</b> did you win any awards, scholarships or held responsibilities? ",
          ],
          "nextUrl"=>"new_cv_parser/ed_info/edu");   
         echo json_encode($data);
      }
    }
  }

  /// Main Work Experience Section

  public function work_experience_section($msg, $cv_id, $cv_item){
    if(strtolower($msg)=="skip exp"){
      $data = array(
            "feedback"=>[
              "a"=>"You have skipped the <b>Work Experience Section</b> This is very unusual but then, I trust you know what you are doing.",
              "b"=>"Lets talk about your proffessional <b>Job Skills</b>.",
              "c"=>"You can skip the whole section by typing 'Skip Skills'",
              "d"=>"Here are some Tips:",
              "e"=>'List your top skills. The more relevant they are to the job you are applying for, the better.',
              "f"=>'Use one or two keywords, not complete sentences. For example: “Project Management“, “Online Marketing“, “HTML“, “SEO“, etc.',
              "g"=>'Make sure to include all important skills for the job you are applying for, even if you are not proficient on some of them. Keep it short. Try to showcase no more than 8 to 10 skills.',
              "h"=>'What is Professional Skill are you most proud of?'
            ],
            "nextUrl"=>"new_cv_parser/sk_name/ski",);   
      echo json_encode($data);
    }
    else {
      if ($cv_item =='j_emp'){
        $this->new_emp_info($msg, $cv_id);
      }  
      if ($cv_item =='j_title'){
        $this->j_title($msg, $cv_id);
      }  
      if ($cv_item =='j_city'){
        $this->j_city($msg, $cv_id);
      }  
      if ($cv_item =='j_state'){
        $this->j_state($msg, $cv_id);
      }  
      if ($cv_item =='j_start'){
        $this->j_start($msg, $cv_id);
      }  
      if ($cv_item =='j_stop'){
        $this->j_stop($msg, $cv_id);
      }  
      if ($cv_item =='j_info'){
        $this->j_info($msg, $cv_id);
      }  
      if ($cv_item =='new_j_emp'){
        $this->new_j_emp($msg, $cv_id);
      }  
    }
  }


  //Sub Work Experience Sections
  public function new_emp_info($msg, $cv_id){
    if(strtolower($msg)=='none'){
      $data = array(
            "feedback"=>[
              "b"=>"You have done pretty well so far, lets work on the <b>Professional Skills </b> you have acquired",
              "c"=>"You can skip the whole section by typing 'Skip Skills'",
              "d"=>"Here are some Tips:",
              "e"=>'List your top skills. The more relevant they are to the job you are applying for, the better.',
              "f"=>'Use one or two keywords, not complete sentences. For example: “Project Management“, “Online Marketing“, “HTML“, “SEO“, etc.',
              "g"=>'Make sure to include all important skills for the job you are applying for, even if you are not proficient on some of them. Keep it short. Try to showcase no more than 8 to 10 skills.',
              "h"=>'Over to you....'
            ],
            "nextUrl"=>"new_cv_parser/sk_name/ski",);  
           echo json_encode($data);
    }
    else
    { 
      if($this->db->insert('experience', array('e_uc_id'=>$cv_id, 'e_employer'=>$msg))){
        $empId = $this->db->insert_id();
        $this->session->set_userdata('empId', $empId);
        $this->session->set_userdata('j_emp', $msg);
         $data = array(
          "feedback"=>[
            "a"=>"You are doing amazing... I know I told you that before",
            "b"=>"What was your Role/Position at <b>'$msg'</b> ?",
            "c"=>"For example, Accountant, Cabin Crew, Front-end Developer etc",
          ],
          "nextUrl"=>"new_cv_parser/j_title/exp");   
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "c"=> "Please pardon me one last time, What is the name of your last employer?"
          ],
          "nextUrl"=>"new_cv_parser/j_emp/exp");   
         echo json_encode($data);
      }
    }
  }

  public function j_title($msg, $cv_id){
      $empId = $this->session->userdata['empId'];
      $e_name = $this->session->userdata['j_emp'];
      if($this->db->update('experience', array('e_jobtitle'=>$msg), array('e_id'=>$empId))){
        $this->session->set_userdata('e_title', $msg);
         $data = array(
          "feedback"=>[
            "c"=> "When did you start working as <b>$msg' at '$e_name'</b>?",
            "b"=>"You can tell me the exact date or just the month and the year. e.g 13/02/2010 or 02/2010 is fine by me",
            "a"=>"While not recomended, you can just give me the year, say 2010"
          ],
          "nextUrl"=>"new_cv_parser/j_start/exp");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time,When did you start working as <b>'$msg' at '$e_name'</b>?",
          ],
          "nextUrl"=>"new_cv_parser/j_title/exp");   
         echo json_encode($data);
      }
  }

  public function j_start($msg, $cv_id){
      $empId = $this->session->userdata['empId'];
      $e_name = $this->session->userdata['j_emp'];
      $e_title = $this->session->userdata['e_title'];
      if($this->db->update('experience', array('e_startdate'=>$msg), array('e_id'=>$empId))){
         $data = array(
          "feedback"=>[
            "c"=> "When did you stop working as <b>'$e_title' at '$e_name'</b>?",
            "b"=>"You can tell me the exact date or just the month and the year. e.g 13/02/2010 or 02/2010 is fine by me",
            "a"=>"If you presently work here just reply with 'Present'"
          ],
          "nextUrl"=>"new_cv_parser/j_stop/exp");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time,When did you start working as <b>'$msg' at '$e_name'</b>?",
          ],
          "nextUrl"=>"new_cv_parser/j_title/exp");   
         echo json_encode($data);
      }
  }

  public function j_stop($msg, $cv_id){
      $empId = $this->session->userdata['empId'];
      $e_name = $this->session->userdata['j_emp'];
      if(strtolower($msg)=='present') {$msg = "Till Date";}
      if($this->db->update('experience', array('e_enddate'=>$msg), array('e_id'=>$empId))){
         $data = array(
          "feedback"=>[
            "c"=> "Which city is <b>$e_name</b> located?",
          ],
          "nextUrl"=>"new_cv_parser/j_city/exp");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time, When did you stop working at <b>$e_name'</b>?",
          ],
          "nextUrl"=>"new_cv_parser/j_stop/exp");   
         echo json_encode($data);
      }
  }

  public function j_city($msg, $cv_id){
      $empId = $this->session->userdata['empId'];
      $e_name = $this->session->userdata['j_emp'];
      $e_title = $this->session->userdata['e_title'];
      if($this->db->update('experience', array('e_city'=>$msg), array('e_id'=>$empId))){
         $data = array(
          "feedback"=>[
            "c"=> "Which state is <b>'$e_name'</b> located?",
        ],
          "nextUrl"=>"new_cv_parser/j_state/exp");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Which State is <b>$msg'</b> located?",
          ],
          "nextUrl"=>"new_cv_parser/j_city/exp");   
         echo json_encode($data);
      }
  }

  public function j_state($msg, $cv_id){
      $empId = $this->session->userdata['empId'];
      $e_name = $this->session->userdata['j_emp'];
      $e_title = $this->session->userdata['e_title'];
      if($this->db->update('experience', array('e_state'=>$msg), array('e_id'=>$empId))){
         $data = array(
          "feedback"=>[
            "c"=> "As the <b>'$e_title' at '$e_name'</b> What were/are your tasks or responsibilities?",
            "d"=>"When describing your job duties, avoid using personal pronouns like “I, ” “me”, “my“ etc.",
            "b"=>"Showcase your skills by using strong action verbs (“led,” “organized”, “coordinated“). Use figures to add value when possible. For example: “decreased production costs by 20%“.",
            "a"=>"Separate each duty with a semicolon, e.g “decreased production costs by 20%; Developed mobile app for Andriod; Wrote reports for CEO, Managed Head of Department's schedule and appointments... “.",
        ],
          "nextUrl"=>"new_cv_parser/j_info/exp");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "When you worked as <b>'$e_title' at '$e_name'</b> What where your tasks or responsibilities?",
          ],
          "nextUrl"=>"new_cv_parser/j_state/exp");   
         echo json_encode($data);
      }
  }
  public function j_info($msg, $cv_id){
      $empId = $this->session->userdata['empId'];
      $e_name = $this->session->userdata['j_emp'];
      $e_title = $this->session->userdata['e_title'];
      if($this->db->update('experience', array('e_info'=>$msg), array('e_id'=>$empId))){
         $data = array(
          "feedback"=>[
            "c"=> "GREAT, you have one <b>Work Experience</b> added",
            "b"=> "Before working at <b>'$e_name'</b> Where else did you work ",
            "a"=> "If you have not worked else where, reply with 'none' to got to the next section ",
        ],
          "nextUrl"=>"new_cv_parser/j_emp/exp");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "When you worked as <b>'$e_title' at '$e_name'</b> What where your tasks or responsibilities?",
          ],
          "nextUrl"=>"new_cv_parser/j_info/exp");   
         echo json_encode($data);
      }
  }

 
 /// Main Hobbies Section

  public function hobbies_section($msg, $cv_id, $cv_item){
    if(strtolower($msg)=="skip hobbies"){
      $data = array(
            "feedback"=>[
              "a"=>"You have skipped the <b>Hobbies Section</b> This is quite common but then, I trust you know what you are doing.",
              "b"=>"Lets talk about your <b>References</b> Then.",
              "c"=>"You can skip the whole section by typing 'Skip Refs'",
              "d"=>"Here are some Tips:",
              "e"=>"Ensure the people are aware that you intend to use them as References",
              "f"=>"They are willing to give a good recommendation about you.",
              "g"=>"They are people that you have worked with/for",
            ],
            "nextUrl"=>"new_cv_parser/r_name/ref",);   
      echo json_encode($data);
    }
    else {
      if ($cv_item =='hob_name'){
        $this->hob_name($msg, $cv_id);
      }    
    }
  }


  //Sub Hobbies Sections
  public function hob_name($msg, $cv_id){
    if(strtolower($msg)=='none'){
      $data = array(
            "feedback"=>[
             "b"=>"It's time to talk about your <b>References</b>...",
              "c"=>"You can skip the whole section by typing 'Skip Refs'",
              "d"=>"Here are some Tips:",
              "e"=>"Ensure the people are aware that you intend to use them as References",
              "f"=>"They are willing to give a good recommendation about you.",
              "g"=>"They are people that you have worked with/for...",
              "a"=>"What is the Full name of your Reference...",
            ],
            "nextUrl"=>"new_cv_parser/r_name/ref",);  
           echo json_encode($data);
    }
    else
    { 
      if($this->db->insert('hobbies', array('hob_uc_id'=>$cv_id, 'hob_name'=>$msg))){
        $skId = $this->db->insert_id();
         $data = array(
          "feedback"=>[
            "a"=>"What other hobby would you like your employer to know about?",
            "b"=>"Reply me with 'none' if you have no more hobbies to add",
          ],
          "nextUrl"=>"new_cv_parser/hob_name/hob");   
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "c"=> "Please pardon me one last time, What other hobby do you have?"
          ],
          "nextUrl"=>"new_cv_parser/hob_name/hob");   
         echo json_encode($data);
      }
    }
  }

  /// Main referees Section

  public function ref_section($msg, $cv_id, $cv_item){
    if(strtolower($msg)=="skip Refs"){
      $data = array(
            "feedback"=>[
              "a"=>"You have skipped the <b>References Section</b>, I trust you know what you are doing.",
              "b"=>"You can now add any <b>Sections</b> that I may not have presented...",
              "c"=>"Some of such sections can be Nominations/Awards, Publications, Seminars/Trainings, etc",
              "d"=>"No matter what, ensure the section is relevant to the job you are applying for",
              "h"=>'Reply with "done" (without quotes) if you do not intend to add any sections'
            ],
            "nextUrl"=>"new_cv_parser/cus_title/cus",);   
      echo json_encode($data);
      exit();
    }
    else {
      if ($cv_item =='r_name'){
        $this->r_name($msg, $cv_id);
      }  
        if ($cv_item =='hob_name'){
        $this->hob_name($msg, $cv_id);
      }  
      if ($cv_item =='ref_name'){
        $this->r_name($msg, $cv_id);
      }  
      if ($cv_item =='r_title'){
        $this->r_title($msg, $cv_id);
      }  
      if ($cv_item =='r_city'){
        $this->r_city($msg, $cv_id);
      }  
      if ($cv_item =='r_state'){
        $this->r_state($msg, $cv_id);
      }  
      if ($cv_item =='r_email'){
        $this->r_email($msg, $cv_id);
      }  
      if ($cv_item =='r_phone'){
        $this->r_phone($msg, $cv_id);
      }  
      if ($cv_item =='r_emp'){
        $this->r_emp($msg, $cv_id);
      }  
    }
  }

  //Sub Work referees Sections
  public function r_name($msg, $cv_id){
    if(strtolower($msg)=='none'){
      $data = array(
            "feedback"=>[
              "b"=>"And we are almost done; if there is a section you want to add that I did not include you can add it now",
              "c"=>"Some of such sections can be Nominations/Awards, Publications, Seminars/Trainings, etc",
              "d"=>"No matter what, ensure the section is relevant to the job you are applying for",
              "g"=>'What would you title this section...?',
              "h"=>'Reply with "done" (without quotes) if you do not intend to add any sections '
            ],
            "nextUrl"=>"new_cv_parser/cus_title/cus");  
           echo json_encode($data);
    }
    else
    { 
      if($this->db->insert('referees', array('ref_uc_id'=>$cv_id, 'ref_name'=>$msg))){
        $refId = $this->db->insert_id();
        $this->session->set_userdata('refId', $refId);
        $this->session->set_userdata('r_name', $msg);
         $data = array(
          "feedback"=>[
            "a"=>"You are doing amazing... I know I told you that before",
            "b"=>"Where does <b>'$msg'</b> work?",
          ],
          "nextUrl"=>"new_cv_parser/r_emp/ref");   
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "c"=> "Please pardon me one last time, What is the name of your referee?"
          ],
          "nextUrl"=>"new_cv_parser/r_name/ref");   
         echo json_encode($data);
      }
    }
  }

  public function r_emp($msg, $cv_id){
   $refId = $this->session->userdata['refId'];
    $r_name = $this->session->userdata['r_name'];
      if($this->db->update('referees', array('ref_emp'=>$msg), array('ref_id'=>$refId))){
        $this->session->set_userdata('r_emp', $msg);
         $data = array(
          "feedback"=>[
            "b"=>"What is <b> $r_name </b>'s Role/Position at <b>'$msg'</b> ?",
            "c"=>"For example, Accountant, Cabin Crew, Front-end Developer etc",
          ],
          "nextUrl"=>"new_cv_parser/r_title/ref");   
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "c"=> "Please pardon me one last time, What is <b> $r_name </b>'s Role/Position at <b>'$msg'</b> ?",
          ],
          "nextUrl"=>"new_cv_parser/r_emp/ref");   
         echo json_encode($data);
      }
  }

  public function r_title($msg, $cv_id){
      $refId = $this->session->userdata['refId'];
      $r_name = $this->session->userdata['r_name'];
      $r_emp = $this->session->userdata['r_emp'];
      if($this->db->update('referees', array('ref_title'=>$msg), array('ref_id'=>$refId))){
        $this->session->set_userdata('ref_title', $msg);
         $data = array(
          "feedback"=>[
            "c"=> "What is <b>'$r_name'</b>'s Phone Number?",
          ],
          "nextUrl"=>"new_cv_parser/r_phone/ref");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time, what is <b>'$r_name's role/position at '$r_emp'</b>?",
          ],
          "nextUrl"=>"new_cv_parser/r_title/ref");   
         echo json_encode($data);
      }
  }

  public function r_phone($msg, $cv_id){
      $refId = $this->session->userdata['refId'];
      $r_name = $this->session->userdata['r_name'];
      $ref_title = $this->session->userdata['ref_title'];
      if($this->db->update('referees', array('ref_phone'=>$msg), array('ref_id'=>$refId))){
         $data = array(
          "feedback"=>[
            "c"=> "What is <b>'$r_name's email address</b>?",
          ],
          "nextUrl"=>"new_cv_parser/r_email/ref");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time, What is <b>'$r_name's Phone Number</b>?",
          ],
          "nextUrl"=>"new_cv_parser/r_phone/ref");   
         echo json_encode($data);
      }
  }

  public function r_email($msg, $cv_id){
      $refId = $this->session->userdata['refId'];
      $r_name = $this->session->userdata['r_name'];
      $r_emp = $this->session->userdata['r_emp'];
      if($this->db->update('referees', array('ref_email'=>$msg), array('ref_id'=>$refId))){
         $data = array(
          "feedback"=>[
            "c"=> "Which city is <b>$r_emp</b> located?",
          ],
          "nextUrl"=>"new_cv_parser/r_city/ref");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Please pardon me one last time, WWhat is <b>'$r_name's email address</b>?",
          ],
          "nextUrl"=>"new_cv_parser/r_email/ref");   
         echo json_encode($data);
      }
  }

  public function r_city($msg, $cv_id){
      $refId = $this->session->userdata['refId'];
      $r_emp = $this->session->userdata['r_emp'];
      $ref_title = $this->session->userdata['ref_title'];
      if($this->db->update('referees', array('ref_city'=>$msg), array('ref_id'=>$refId))){
         $data = array(
          "feedback"=>[
            "c"=> "Which state is <b>'$r_emp'</b> located?",
        ],
          "nextUrl"=>"new_cv_parser/r_state/ref");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Which State is <b>$r_emp</b> located?",
          ],
          "nextUrl"=>"new_cv_parser/r_city/ref");   
         echo json_encode($data);
      }
  }

  public function r_state($msg, $cv_id){
      $refId = $this->session->userdata['refId'];
      $r_name = $this->session->userdata['r_emp'];
      $ref_title = $this->session->userdata['ref_title'];
      if($this->db->update('referees', array('ref_state'=>$msg), array('ref_id'=>$refId))){
         $data = array(
          "feedback"=>[
            "c"=> "GREAT, you have one <b>Referee</b> added",
            "b"=> "Enter the Full Name of Someone else you want to add as <b>Referee</b>",
            "a"=> "If you do not want to add anyone else, reply with 'none' to go to the next section ",
        ],
          "nextUrl"=>"new_cv_parser/r_name/ref");   
         echo json_encode($data);
      }
       else{
         $data = array(
          "feedback"=>[
            "b"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not save your progress",
            "c"=> "Which state is <b>'$r_emp'</b> located?",
          ],
          "nextUrl"=>"new_cv_parser/r_state/ref");   
         echo json_encode($data);
      }
  }


  /// Main custom_sections Section

  public function custom_section($msg, $cv_id, $cv_item){
    if(strtolower($msg)=="none"){
      $data = array(
            "feedback"=>[
              "a"=>"<b> A BIG CONGRATULATIONS !!!</b>. You are really amazing and a delight to work with. ",
              "b"=>"Reply with 'Preview' (without quotes) to preview and download your CV/Resume ",
              "c"=>"Want to create another CV? yu can do so by typing 'New' (without quotes)",
              "d"=>"Type 'Logout' (without quotes) if you want to Sign Out now",
            ],
            "nextUrl"=>"cv_preview/$cv_id",);   
      echo json_encode($data);
    }
    else {
      if ($cv_item =='cus_title'){
        $this->cus_title($msg, $cv_id);
      }  
      if ($cv_item =='cus_info'){
        $this->cus_info($msg, $cv_id);
      }   
    }
  }


  //Sub custom_sections Sections
  public function cus_title($msg, $cv_id){
    if(strtolower($msg)=='done'){
      $data = array(
            "feedback"=>[
              "a"=>"<b> A BIG CONGRATULATIONS !!!</b>. You are really amazing and a delight to work with. ",
              "b"=>"Reply with 'Preview' (without quotes) to preview and download your CV/Resume ",
              "c"=>"Want to create another one? yu can do that by typing 'New' (without quotes)",
              "d"=>"Type 'Logout' (without quotes) if you want to Sign Out now",
            ],
            "nextUrl"=>"preview_cv",);   
           echo json_encode($data);
    }
    else
    { 
      if($this->db->insert('custom_sections', array('cus_uc_id'=>$cv_id, 'cus_title'=>$msg))){
        $cusId = $this->db->insert_id();
        $this->session->set_userdata('cusId', $cusId);
        $this->session->set_userdata('cus_title', $msg);
         $data = array(
          "feedback"=>[
            "a"=>"What Remarkable things would you like your employer to know about your <b>$msg</b>?",
            "b"=>"If you have more than one entries, separate each with a semicolon (;) ",
            "c"=>"e.g Awarded best designer for Afri-Fashion show 2016; Nominated for best custume design in 2017 - GRAMMY Awards 2017 ",
          ],
          "nextUrl"=>"new_cv_parser/cus_info/cus");   
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "a"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
              "b"=>"If there is a section you want to add that I did not include you can add it now",
              "c"=>"Some of such sections can be Nominations/Awards, Publications, Seminars/Trainings, etc",
              "d"=>"No matter what, ensure the section is relevant to the job you are applying for",
              "g"=>'What would you title this section...?',
              "h"=>'Reply with "done" (without quotes) if you do not intend to add any sections '
            ],
            "nextUrl"=>"new_cv_parser/cus_title/cus",);     
         echo json_encode($data);
      }
    }
  }

  public function cus_info($msg, $cv_id){
     $cusId = $this->session->userdata['cusId'];
     $cus_title = $this->session->userdata['cus_title'];
      if($this->db->update('custom_sections', array('cus_info'=>$msg), array('cus_id'=>$cusId) )){
         $data = array(
          "feedback"=>[
            "b"=>"You can still add another <b>Section</b> that I may not have presented...",
            "c"=>"Some of such sections can be Nominations/Awards, Publications, Seminars/Trainings, etc",
            "d"=>"No matter what, ensure the section is relevant to the job you are applying for",
            "h"=>'Reply with "done" (without quotes) if you do not intend to add any sections'
            ],
            "nextUrl"=>"new_cv_parser/cus_title/cus",) ;
         echo json_encode($data);

      }
      else
      {
         $data = array(
          "feedback"=>[
            "a"=>"I am sorry ".$_SESSION['uname'].", I really tried but could not process that request",
            "d"=>"What Remarkable things would you like your employer to know about your <b>$cus_title</b>?",
            "b"=>"If you have more than one entries, separate each with a semicolon (;) ",
            "c"=>"e.g Awarded best designer for Afri-Fashion show 2016; Nominated for best custume design in 2017 - GRAMMY Awards 2017 ",
          ],
          "nextUrl"=>"new_cv_parser/cus_info/cus");     
         echo json_encode($data);
      }
  }

  /////END SUB SECTIONS 


  ////START MAIN CV_MAKER FUNCTION
  public function new_cv_maker($msg, $cv_id, $cv_sec, $cv_item){
  if ($cv_sec  =='bio'){
    $this->personal_section($msg, $cv_id, $cv_item);
  } 
  if ($cv_sec  =='con'){
    $this->contacts_section($msg, $cv_id, $cv_item);
  } 
  if ($cv_sec  =='sum'){
    $this->summary_section($msg, $cv_id, $cv_item);
  } 
  if ($cv_sec  =='exp'){
    $this->work_experience_section($msg, $cv_id, $cv_item);
  } 
  if ($cv_sec  =='ski'){
    $this->skills_section($msg, $cv_id, $cv_item);
  } 
  if ($cv_sec  =='edu'){
    $this->education_section($msg, $cv_id, $cv_item);
  } 
  if ($cv_sec  =='hob'){
    $this->hobbies_section($msg, $cv_id, $cv_item);
  } 
  if ($cv_sec  =='ref'){
    $this->ref_section($msg, $cv_id, $cv_item);
  } 
  if ($cv_sec  =='cus'){
    $this->custom_section($msg, $cv_id, $cv_item);
  }
  if ($cv_sec  =='cvn'){
    $this->name_cv();
  }  

  // else{
  //     $data = array(
  //         "feedback"=>[
  //           "a"=>"Pardon me, but there seems to be an issue",
  //           "b"=>"Please enter either Edit (to edit and existing) CV or New (to create a new CV)"
  //         ],
  //         "nextUrl"=>"create_new_cv");   
  //        echo json_encode($data);

  //   }
}

}